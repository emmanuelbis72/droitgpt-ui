import React, { useEffect, useState } from "react";
import { fetchPaymentConfig } from "../../services/paymentsApi.js";

export default function ServicePrice({ type, apiBase }) {
  const [catalogue, setCatalogue] = useState(null);
  useEffect(() => {
    let active = true;
    fetchPaymentConfig(apiBase).then(data => {
      if (active) setCatalogue(data.documents || {});
    }).catch(() => { if (active) setCatalogue({}); });
    return () => { active = false; };
  }, [apiBase]);
  if (!catalogue) return "…";
  const price = catalogue[type];
  return price?.configured ? `${price.amount} ${price.currency}` : "tarif indisponible";
}
