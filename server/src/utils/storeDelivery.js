export const STORE_FREE_DELIVERY_THRESHOLD = 500;

export const qualifiesForFreeStoreDelivery = (orderSubtotal) => (
  Number(orderSubtotal || 0) >= STORE_FREE_DELIVERY_THRESHOLD
);

export const resolveStoreDeliveryCharge = ({
  requiresShipping,
  configuredDeliveryCharge,
  orderSubtotal,
}) => {
  if (!requiresShipping || qualifiesForFreeStoreDelivery(orderSubtotal)) return 0;
  return Math.max(0, Number(configuredDeliveryCharge) || 0);
};
