import Subscription from '../../DB/models/Subscription.js';
import User from '../../DB/models/User.js';
export async function hasSubscription(userId) {
 const now = new Date();
 const [paid, manual] = await Promise.all([
  Subscription.exists({userId,startsAt:{$lte:now},endsAt:{$gt:now}}),
  User.exists({_id:userId,manualAccessUntil:{$gt:now}}),
 ]);
 return Boolean(paid || manual);
}
export async function getSubscriptions(userId) {
 return Subscription.find({userId}).populate('planId').sort({startsAt:-1}).lean();
}

