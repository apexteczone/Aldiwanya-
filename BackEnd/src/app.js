import mongoose from 'mongoose';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import cors from 'cors';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import connectDB from './DB/connection.js';
import {validateConfig} from './config.js';
import authentication,{allowTo} from './middlewares/authMiddleware.js';
import {uploadRoot} from './middlewares/upload.middleware.js';
import authRouter from './Modules/Auth/authController.js';
import {verifyEmailVerificationIndexes} from './Modules/Auth/auth.service.js';
import gradeRouter from './Modules/Grade/grade.route.js';
import courseRouter from './Modules/Course/course.route.js';
import lessonRouter from './Modules/Lesson/lesson.route.js';
import pdfRouter from './Modules/PDF/pdf.router.js';
import moduleRouter from './Modules/Module/module.controller.js';
// import planRouter from './Modules/Plan/Plan.controller.js';
import userRouter from './Modules/User/user.route.js';
import contentRouter from './Modules/Content/content.controller.js';
import libraryRouter from './Modules/Content/library.router.js';
// import createPaymentRouter from './Modules/Payment/paymentController.js';
// import {verifyPaymentIndexes} from './Modules/Payment/payment.service.js';
// import {paymentConfig} from './Modules/Payment/payment.config.js';
import adminRouter from './Modules/Admin/adminController.js';
import PlatformSettings from './DB/models/PlatformSettings.js';
import studentRouter from './Modules/Content/student.router.js';
import notificationRouter from './Modules/User/notification.router.js';
import {verifyNotificationIndexes} from './Modules/User/notification.service.js';
import globalErrorHandler from './utils/errorHandling/globalErrorHandler.js';
export default async function bootstrap(app,express,{connect=true,paymentOptions}={}) {
const { origins } = validateConfig();
    const allowedOrigins = new Set([
  ...origins,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://cwflw46v-5173.eun1.devtunnels.ms"
]);
 if(connect) await connectDB();
 if(process.env.NODE_ENV==='production') {
  await verifyNotificationIndexes();
  await verifyEmailVerificationIndexes();
 }
 // if(process.env.NODE_ENV==='production'&&paymentConfig().configured) await verifyPaymentIndexes();
 app.disable('x-powered-by');
 if(process.env.TRUST_PROXY_HOPS) app.set('trust proxy',Number(process.env.TRUST_PROXY_HOPS));
 app.use(helmet({referrerPolicy:{policy:'strict-origin-when-cross-origin'},crossOriginResourcePolicy:{policy:'same-site'},contentSecurityPolicy:{directives:{scriptSrc:["'self'",'https://www.youtube.com','https://s.ytimg.com'],imgSrc:["'self'",'data:','blob:','https:'],mediaSrc:["'self'",'https:','blob:'],frameSrc:['https://www.youtube-nocookie.com','https://player.vimeo.com']}}}));
app.use(cors({
  origin: (origin, cb) => {
    const allowed = !origin || allowedOrigins.has(origin);

    console.log("CORS CHECK:", {
      origin,
      allowed
    });

    cb(
      allowed
        ? null
        : new Error("Origin not allowed", { cause: 403 }),
      allowed
    );
  },
  credentials: true
}));

 app.use(express.json({ limit: '128kb' }));
 app.use(express.urlencoded({extended:false,limit:'128kb'}));
 app.get('/health',(req,res)=>res.status(mongoose.connection.readyState===1?200:503).json({ok:mongoose.connection.readyState===1}));
 app.use('/uploads/avatars',express.static(path.join(uploadRoot,'avatars'),{dotfiles:'deny',index:false,setHeaders:res=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');}}));
 app.use('/uploads/images',express.static(path.join(uploadRoot,'images'),{dotfiles:'deny',index:false,setHeaders:res=>res.setHeader('X-Content-Type-Options','nosniff')}));
 app.use('/uploads/pdfs',express.static(path.join(uploadRoot,'pdfs'),{dotfiles:'deny',index:false,fallthrough:false,setHeaders:res=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Disposition','attachment');
  res.setHeader('Cross-Origin-Resource-Policy','cross-origin');
 }}));
 const api=express.Router();
 const authLimit=rateLimit({windowMs:15*60*1000,limit:100,standardHeaders:'draft-8',legacyHeaders:false});
 api.use('/auth',authLimit,authRouter);
 api.use('/user',userRouter);
 api.use('/notifications',notificationRouter);
 // api.use('/plan',planRouter); // Temporarily paused; keep its implementation for later.
 api.get('/public/settings',async(req,res)=>{
  const row=await PlatformSettings.findById('platform').select('general.contactEmail general.phoneCountryCode general.phoneNumber general.address general.liveStreamUrl general.whatsappUrl socialLinks').lean();
  res.set('Cache-Control','no-store').json({success:true,data:row||{general:{},socialLinks:{}}});
 });
 // api.use('/payments',createPaymentRouter(paymentOptions)); // Temporarily paused; keep its implementation for later.
 api.use('/library',libraryRouter);
 const admin=express.Router();
 admin.use(authentication(),allowTo(['Admin']));
 admin.use('/grades',gradeRouter);
 admin.use('/courses',courseRouter);
 admin.use('/lessons',lessonRouter);
 admin.use('/pdfs',pdfRouter);
 admin.use(moduleRouter);
 admin.use(adminRouter);
 api.use('/admin',admin);
 api.use(contentRouter);
 api.use(studentRouter);
 app.use('/api/v1',api);
 const serveFrontend=process.env.SERVE_FRONTEND==='true';
 app.use('/',(req,res,next)=>serveFrontend&&req.method==='GET'&&req.get('accept')?.includes('text/html')?next():api(req,res,next));
 if(serveFrontend) {
  const frontend=fileURLToPath(new URL('../../FrontEnd/aldiwanya-platform/dist/',import.meta.url));
  if(!existsSync(path.join(frontend,'index.html'))) throw new Error('Build the frontend before starting with SERVE_FRONTEND=true');
  app.use(express.static(frontend,{index:false,dotfiles:'deny'}));
  app.use((req,res,next)=>req.method==='GET'&&!req.path.startsWith('/api/')&&req.get('accept')?.includes('text/html')?res.sendFile(path.join(frontend,'index.html')):next());
 }
 app.use((req,res)=>res.status(404).json({success:false,error:{message:'Route not found'}}));
 app.use(globalErrorHandler);
}
