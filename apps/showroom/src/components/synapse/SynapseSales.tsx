"use client";

import { useState } from "react";
import type { Plan } from "@/lib/synapse-site";
import { SynapseContact } from "./SynapseContact";
import { SynapsePlans } from "./SynapsePlans";
import { SynapseQuote } from "./SynapseQuote";

const goToContact = () => document.getElementById("contacto")?.scrollIntoView({ behavior: "smooth" });

export function SynapseSales() {
  const [message, setMessage] = useState("");
  const request = (text: string) => {
    setMessage(text);
    goToContact();
  };
  return (
    <>
      <SynapsePlans onChoose={(plan: Plan) => request(`Me interesa el plan ${plan.name}.`)} />
      <SynapseQuote onRequest={request} />
      <SynapseContact message={message} onMessageChange={setMessage} />
    </>
  );
}
