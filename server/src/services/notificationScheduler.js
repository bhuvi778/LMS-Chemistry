import NotificationCampaign from '../models/NotificationCampaign.js';
import { notifyMany } from '../controllers/notification.controller.js';
import { resolveNotificationRecipients } from './notificationAudience.service.js';

export function startNotificationScheduler() {
  // Check every 30 seconds
  setInterval(async () => {
    try {
      const now = new Date();
      const pendingCampaigns = await NotificationCampaign.find({
        status: 'scheduled',
        scheduledAt: { $lte: now },
      });

      for (const campaign of pendingCampaigns) {
        console.log(`[Scheduler] Dispatching scheduled campaign: ${campaign.title}`);
        
        const userIds = await resolveNotificationRecipients({
          target: campaign.target,
          targetUserIds: campaign.targetUserIds,
          targetCourseId: campaign.targetCourseId,
          targetAudience: campaign.targetAudience,
        });

        if (userIds.length > 0) {
          const count = await notifyMany(userIds, {
            title: campaign.title,
            message: campaign.message,
            link: campaign.link || '',
            image: campaign.image || '',
            type: 'alert',
            showBuyButton: campaign.showBuyButton,
            buyCourseId: campaign.buyCourseId,
            showCallButton: campaign.showCallButton,
            callPhoneNumber: campaign.callPhoneNumber,
            isDismissable: campaign.isDismissable,
            campaignId: campaign._id,
          });

          campaign.deliveryCount = count;
          campaign.status = 'sent';
          await campaign.save();
          console.log(`[Scheduler] Dispatched successfully to ${count} students.`);
        } else {
          // If no recipients, mark sent with 0 count
          campaign.status = 'sent';
          campaign.deliveryCount = 0;
          await campaign.save();
          console.log(`[Scheduler] No recipients found. Marked campaign as sent.`);
        }
      }
    } catch (err) {
      console.error('[Scheduler] Error processing scheduled notifications:', err.message);
    }
  }, 30000);
}
