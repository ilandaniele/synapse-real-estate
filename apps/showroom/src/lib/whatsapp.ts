/** wa.me chat link for an E.164 number ("+5491155550000"), with the message pre-filled. */
export function whatsappLink(number: string, message: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
