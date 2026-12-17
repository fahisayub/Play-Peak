'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { createAddressBody, INDIAN_STATES, type LocatedAddress } from '@playpeak/shared';
import { FormField } from '@/components/form-field';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { UseMyLocation } from './use-my-location';
import { addAddress, changeAddress, type AddressInput } from './address-requests';
import type { AddressData } from './address-types';

/** What the person has typed: all text. The shared schema checks it (and the state against the list) on submit. */
interface Values {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
}

interface AddressFormProps {
  /** The address being edited; leave out to add a new one. */
  address?: AddressData;
  onSaved: (address: AddressData) => void;
  onCancel?: () => void;
}

const FIELDS = ['name', 'phone', 'line', 'city', 'state', 'pin'] as const;

const EMPTY: Values = { name: '', phone: '', line: '', city: '', state: '', pin: '' };

const startingValues = (address?: AddressData): Values =>
  address ? { ...address, phone: address.phone.replace(/^\+91/, '') } : EMPTY;

/** Add or edit an address. Used on the addresses page and inside checkout. Errors sit under their fields. */
export function AddressForm({ address, onSaved, onCancel }: AddressFormProps) {
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(createAddressBody) as unknown as Resolver<Values>,
    defaultValues: startingValues(address),
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    // The form's text is what the person typed; the API cleans it (phone with the country code, trimmed text).
    const input: AddressInput = { ...values };
    const result = address ? await changeAddress(address.id, input) : await addAddress(input);
    if (result.ok) return onSaved(result.data);
    for (const [field, text] of Object.entries(result.fields ?? {})) {
      if ((FIELDS as readonly string[]).includes(field))
        setError(field as keyof Values, { message: text });
    }
    setMessage(result.message);
  });

  /** Only the parts the map found are filled; the rest stay as typed. Each is checked as if typed. */
  const fillFrom = (found: LocatedAddress) => {
    for (const field of ['city', 'state', 'pin'] as const) {
      const value = found[field];
      if (value) setValue(field, value, { shouldValidate: true, shouldDirty: true });
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {message ? <InlineError message={message} /> : null}
      <FormField label="Full name" error={errors.name?.message}>
        {(c) => <Input {...c} autoComplete="name" {...register('name')} />}
      </FormField>
      <FormField label="Phone number" hint="10 digits" error={errors.phone?.message}>
        {(c) => (
          <Input
            {...c}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            {...register('phone')}
          />
        )}
      </FormField>
      <FormField label="Address" error={errors.line?.message}>
        {(c) => <Input {...c} autoComplete="street-address" {...register('line')} />}
      </FormField>
      <UseMyLocation onFound={fillFrom} />
      <FormField label="City" error={errors.city?.message}>
        {(c) => <Input {...c} autoComplete="address-level2" {...register('city')} />}
      </FormField>
      <FormField label="State" error={errors.state?.message}>
        {(c) => (
          <Controller
            name="state"
            control={control}
            render={({ field }) => (
              <Select
                {...c}
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                autoComplete="address-level1"
                placeholder="Choose a state"
                options={INDIAN_STATES.map((state) => ({ value: state, label: state }))}
              />
            )}
          />
        )}
      </FormField>
      <FormField label="PIN code" hint="6 digits" error={errors.pin?.message}>
        {(c) => (
          <Input {...c} inputMode="numeric" autoComplete="postal-code" {...register('pin')} />
        )}
      </FormField>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" loading={isSubmitting}>
          Save address
        </Button>
        {onCancel ? (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
