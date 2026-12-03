// This module deliberately has no model imports: schemas can use it without
// circular imports. Payment success remains independent of notification errors.
export function whatsappPurchaseHooks(schema, { statusField = 'status', paidValues = ['paid'], amountField = 'amount' } = {}) {
  const paid = doc => paidValues.includes(doc[statusField]) && (Number(doc[amountField]) > 0 || Number(doc.coinsRedeemed) > 0 || Number(doc.coinDiscount) > 0);
  const notify = async doc => {
    if (process.env.WHATSAPP_AUTOMATION_ENABLED !== 'true' || !doc || !paid(doc)) return;
    const { notifyPurchase, safelyNotify } = await import('./whatsappAutomation.service.js');
    await safelyNotify(() => notifyPurchase(doc, doc.constructor.modelName));
  };
  schema.pre('save', function (next) {
    this.$locals.whatsappPurchaseChanged = this.isNew || this.isModified(statusField) || this.isModified('razorpayPaymentId');
    next();
  });
  schema.post('save', async function (doc) {
    if (doc.$locals.whatsappPurchaseChanged) await notify(doc);
  });
  for (const operation of ['updateOne', 'findOneAndUpdate']) {
    schema.pre(operation, async function () {
      if (process.env.WHATSAPP_AUTOMATION_ENABLED !== 'true') return;
      const update = this.getUpdate();
      const status = update?.$set?.[statusField] ?? update?.[statusField] ?? update?.$setOnInsert?.[statusField];
      if (!paidValues.includes(status)) return;
      this._whatsappPurchaseChanged = true;
      this._whatsappRecord = await this.model.findOne(this.getFilter()).select('_id').lean();
    });
    schema.post(operation, async function (result) {
      if (!this._whatsappPurchaseChanged) return;
      const id = result?._id || result?.upsertedId || this._whatsappRecord?._id;
      if (id) await notify(await this.model.findById(id));
    });
  }
}
