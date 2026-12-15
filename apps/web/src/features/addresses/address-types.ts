export interface AddressData {
  id: string;
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

/** `+919876543210` is shown as `98765 43210`, the way people write it. */
export const showPhone = (phone: string): string => {
  const digits = phone.replace(/^\+91/, '');
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
};

/** The one-line form of an address, as the order summary shows it. */
export const addressLines = (a: Pick<AddressData, 'name' | 'line' | 'city' | 'state' | 'pin'>) => [
  a.name,
  a.line,
  `${a.city}, ${a.state} ${a.pin}`,
];
