"use client";

import { Label, ListBox, Select } from "@heroui/react";

export type Option = { value: string; label: string };

/** Select HeroUI controlado con lista simple de opciones. */
export function SelectField({ label, value, onChange, options, placeholder, className }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <Select className={className} placeholder={placeholder ?? "Selecciona"} value={value} onChange={(k) => onChange(String(k ?? ""))}>
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {options.map((o) => (
            <ListBox.Item key={o.value} id={o.value} textValue={o.label}>
              {o.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
