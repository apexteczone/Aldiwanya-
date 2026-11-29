import {Router} from 'express';
import Joi from 'joi';
import {rateLimit} from 'express-rate-limit';
import {changeAdminPassword, changeAdminPasswordSchema} from './admin.password.controller.js';
import {getSettings,saveSettings,settingsSchema} from './admin.settings.controller.js';
import User from '../../DB/models/User.js';
import Course from '../../DB/models/Course.js';
import Lesson from '../../DB/models/Lesson.js';
import PDF from '../../DB/models/PDF.js';
import Subscription from '../../DB/models/Subscription.js';
import Payment from '../../DB/models/Payment.js';
import validation from '../../middlewares/validation.middleware.js';
import {revokeRealtime} from '../User/realtime.js';
import {removeAvatarFile} from '../User/avatar.controller.js';
const router=Router();
router.get('/settings',getSettings);
router.patch('/settings',validation(settingsSchema),saveSettings);
router.patch('/password', rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}), validation(changeAdminPasswordSchema), changeAdminPassword);
const id=Joi.string().hex().length(24);
const idParams=validation(Joi.object({id:id.required()}),'params');
router.get('/dashboard-stats',async(req,res)=>{
 const [freePdfs,totalCourses,registeredStudents,recentStudents]=await Promise.all([
 PDF.countDocuments({isFreePreview:true}),Course.countDocuments(),User.countDocuments({role:'Student'}),User.find({role:'Student'}).select('fullName createdAt').sort({createdAt:-1}).limit(5).lean()]);
 res.json({success:true,data:{stats:{freePdfs:{count:freePdfs,newCount:0},totalCourses:{count:totalCourses,newCount:0},registeredStudents:{count:registeredStudents,percent:0}},recentStudents:recentStudents.map(u=>({id:u._id,name:u.fullName,date:u.createdAt.toISOString().slice(0,10)}))}});
});
router.get('/students',async(req,res)=>{
 const query={role:'Student'};
 const search=String(req.query.search||'').trim();
 if(search) query.$or=['fullName','email','phoneNumber'].map(field=>({[field]:new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')}));
 if([10,11,12].includes(Number(req.query.grade))) query.gradePreference=Number(req.query.grade);
 const since = req.query.since ? new Date(req.query.since) : null;
 if (since && !Number.isNaN(since.getTime())) query.createdAt = {$gte: since};
 const users=await User.find(query).select('fullName email phoneNumber gradePreference createdAt avatarUrl').sort({createdAt:-1}).lean();
 const rows=users.map(user=>({...user,id:user._id,name:user.fullName,phone:user.phoneNumber,grade:user.gradePreference||'',joinDate:user.createdAt?.toISOString().slice(0,10)||''}));
 res.json({success:true,data:rows});
});
router.patch('/students/:id',idParams,validation(Joi.object({gradePreference:Joi.number().valid(10,11,12).allow(null)}).min(1)),async(req,res)=>{
 const updates={};
 if(Object.hasOwn(req.body,'gradePreference')) updates.gradePreference=req.body.gradePreference;
 // if(Object.hasOwn(req.body,'manualAccessMonths')) updates.manualAccessUntil=...; // Temporarily paused with billing.
 const user=await User.findOneAndUpdate({_id:req.params.id,role:'Student'},{$set:updates},{new:true,runValidators:true}).select('fullName email phoneNumber gradePreference createdAt avatarUrl').lean();
 if(!user)throw new Error('Student not found',{cause:404});
 res.json({success:true,data:user});
});
router.delete('/students/:id',idParams,async(req,res)=>{
 if(await Subscription.exists({userId:req.params.id})||await Payment.exists({user_id:req.params.id})) throw new Error('Student has financial records; deletion is not allowed',{cause:409});
 const user=await User.findOneAndDelete({_id:req.params.id,role:'Student'});
 if(!user) throw new Error('Student not found',{cause:404});
 revokeRealtime(user._id);await removeAvatarFile(user.avatarUrl);
 res.json({success:true});
});
/* Temporarily disabled while billing is postponed. Keep the route code for reactivation.
router.get('/subscriptions',async(req,res)=>{
 const rows=await Subscription.find().populate('userId','fullName email').populate('planId').lean();
 const now=Date.now();res.json({success:true,data:rows.map(s=>({id:s._id,student:s.userId?.fullName||'Deleted user',course:'جميع المناهج',planType:s.planId?.title||'',startDate:s.startsAt.toISOString().slice(0,10),endDate:s.endsAt.toISOString().slice(0,10),amount:'—',status:s.endsAt.getTime()<=now?'expired':s.startsAt.getTime()>now?'scheduled':s.endsAt.getTime()-now<7*86400000?'expiring':'active'}))});
});
router.delete('/subscriptions/:id',idParams,(req,res)=>res.status(409).json({success:false,error:{message:'Financial history is retained. Subscription cancellation requires the completed payment integration.'}}));
router.get('/payments',async(req,res)=>{
 const rows=await Payment.find().populate('user_id','fullName').populate('plan_id','title').select('-idempotency_key').lean();
 res.json({success:true,data:rows.map(p=>({id:p._id,student:p.user_id?.fullName||'Deleted user',course:p.plan_id?.title||'',amount:p.price_snapshot+' '+p.currency,amountValue:p.price_snapshot,currency:p.currency,methodType:p.provider||'unknown',method:p.provider||'—',date:p.created_at?.toISOString().slice(0,10),trx:p.provider_reference||'—',status:p.status==='succeeded'?'success':['failed','canceled'].includes(p.status)?'failed':'pending'}))});
});
*/
export default router;
