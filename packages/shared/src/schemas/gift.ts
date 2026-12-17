import { z } from 'zod';
import { GIFT_STYLE_IDS, GIFT_WRAP, cleanMessage, countCharacters } from '../gift-wrap';

const messageSchema = z
  .string()
  .max(GIFT_WRAP.messageMaxRawLength, 'Your message is too long.')
  .transform(cleanMessage)
  .refine((text) => countCharacters(text) <= GIFT_WRAP.messageMaxLength, {
    message: `Keep your message to ${GIFT_WRAP.messageMaxLength} characters.`,
  });

/** Gift wrap is chosen at checkout: no `gift` means no wrap. The price is never sent (GIFT-4). */
export const giftOptionSchema = z.object({
  style: z.enum(GIFT_STYLE_IDS, 'Choose a gift wrap style.'),
  message: messageSchema.optional(),
});
