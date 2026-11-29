// import {getSubscriptions} from "../Subscription/subscription.service.js"; // Billing is paused.
import * as userServices from "./user.service.js";
import {accountChanged} from './realtime.js';

export const getMyProfile = async (
  req,
  res
) => {
  const user = await userServices.getMyProfile(
    req.user._id
  );

  return res.status(200).json({
    success: true,
    data: {
      user,
      // subscriptions: await getSubscriptions(req.user._id), // Keep for later reactivation.
    },
  });
};

export const updateMyProfile = async (
  req,
  res
) => {
  const user =
    await userServices.updateMyProfile(
      req.user._id,
      req.body
    );
  accountChanged(req.user._id);

  return res.status(200).json({
    success: true,
    data: {
      user,
    },
  });
};
