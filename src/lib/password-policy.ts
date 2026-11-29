/** Política de seguridad de contraseñas compartida entre cliente y servidor. */
export const passwordRules = [
  { id: "len", label: "Mínimo 10 caracteres", test: (v: string) => v.length >= 10 },
  { id: "upper", label: "Una mayúscula", test: (v: string) => /[A-ZÁÉÍÓÚÑ]/.test(v) },
  { id: "lower", label: "Una minúscula", test: (v: string) => /[a-záéíóúñ]/.test(v) },
  { id: "num", label: "Un número", test: (v: string) => /\d/.test(v) },
  { id: "sym", label: "Un símbolo", test: (v: string) => /[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]/.test(v) },
] as const;

export const isStrongPassword = (v: string) => passwordRules.every((r) => r.test(v));

/** Genera una contraseña segura con crypto del navegador o de Node. */
export function generatePassword(length = 14): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%*?-_+"];
  const all = sets.join("");
  const rand = (n: number) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  };
  const chars = sets.map((s) => s[rand(s.length)]);
  while (chars.length < length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
