export const getRazorpayLogoUrl = () => {
  const logoPath = '/logo-login.png';
  if (typeof window === 'undefined' || !window.location?.origin) return logoPath;
  return `${window.location.origin}${logoPath}`;
};

let checkoutPromise;

export const loadRazorpayCheckout = () => {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (checkoutPromise) return checkoutPromise;

  checkoutPromise = new Promise((resolve) => {
    const source = 'https://checkout.razorpay.com/v1/checkout.js';
    let script = document.querySelector(`script[src="${source}"]`);
    const timeout = window.setTimeout(() => finish(false), 15_000);

    const finish = (ready) => {
      window.clearTimeout(timeout);
      if (!ready) checkoutPromise = undefined;
      resolve(Boolean(ready && window.Razorpay));
    };

    if (!script) {
      script = document.createElement('script');
      script.src = source;
      script.async = true;
      script.dataset.razorpayCheckout = 'true';
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => finish(true), { once: true });
    script.addEventListener('error', () => {
      script.remove();
      finish(false);
    }, { once: true });
  });

  return checkoutPromise;
};
