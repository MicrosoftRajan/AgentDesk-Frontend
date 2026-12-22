/* Sign-in and sign-up form rules (plan 30). They mirror the server's rules in
backend/src/modules/auth/auth.validation.ts so mistakes show before sending; the server stays
the authority. No imports, so `node --test` can run it. */

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const MAX_NAME = 100;
export const MAX_EMAIL = 254;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL = /\p{Cc}/u;

export type SignInField = "email" | "password";
export type SignUpField = "fullName" | "email" | "password" | "confirm" | "agreed";
export type Errors<K extends string> = Partial<Record<K, string>>;

export function hasErrors(errors: Errors<string>): boolean {
  return Object.values(errors).some(Boolean);
}

function emailError(value: string): string | undefined {
  const email = value.trim();
  if (!email) return "Enter your email";
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) return "Enter a valid email, e.g. name@example.com";
  return undefined;
}

export function validateSignIn(values: { email: string; password: string }): Errors<SignInField> {
  const errors: Errors<SignInField> = {};
  const email = emailError(values.email);
  if (email) errors.email = email;
  if (!values.password) errors.password = "Enter your password";
  else if (values.password.length > PASSWORD_MAX) errors.password = `Use ${PASSWORD_MAX} characters or fewer`;
  return errors;
}

export function validateSignUp(values: {
  fullName: string;
  email: string;
  password: string;
  confirm: string;
  agreed: boolean;
}): Errors<SignUpField> {
  const errors: Errors<SignUpField> = {};
  const name = values.fullName.trim();
  if (!name) errors.fullName = "Enter your name";
  else if (name.length > MAX_NAME) errors.fullName = `Use ${MAX_NAME} characters or fewer`;
  else if (CONTROL.test(name)) errors.fullName = "Remove unusual characters from the name";

  const email = emailError(values.email);
  if (email) errors.email = email;

  if (!values.password) errors.password = "Enter a password";
  else if (values.password.trim().length === 0) errors.password = "Password cannot be only spaces";
  else if (values.password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters`;
  else if (values.password.length > PASSWORD_MAX) errors.password = `Use ${PASSWORD_MAX} characters or fewer`;

  if (!values.confirm) errors.confirm = "Confirm your password";
  else if (values.confirm !== values.password) errors.confirm = "Passwords do not match";

  if (!values.agreed) errors.agreed = "Agree to Terms & Privacy to continue";
  return errors;
}

const SERVER_FIELD: Record<string, SignUpField> = {
  fullName: "fullName",
  email: "email",
  password: "password",
  confirmPassword: "confirm",
};

const SERVER_MESSAGE: Record<SignUpField, string> = {
  fullName: "The clinic couldn't accept this name",
  email: "Enter a valid email, e.g. name@example.com",
  password: `Choose a less common password of ${PASSWORD_MIN}–${PASSWORD_MAX} characters`,
  confirm: "Passwords do not match",
  agreed: "Agree to Terms & Privacy to continue",
};

/** Turns a 400 VALIDATION_ERROR's details ("body.email" or "email") into field messages. */
export function mapAuthServerErrors(details: readonly { path: string }[]): Errors<SignUpField> {
  const errors: Errors<SignUpField> = {};
  for (const { path } of details) {
    const field = SERVER_FIELD[path.split(".").pop() ?? ""];
    if (field) errors[field] = SERVER_MESSAGE[field];
  }
  return errors;
}

/* Plan 40: the set-password screen (invitations and password resets). The token comes from the link. */
export type ResetField = "password" | "confirm";

export function validateResetPassword(values: { password: string; confirm: string }): Errors<ResetField> {
  const errors: Errors<ResetField> = {};
  if (!values.password) errors.password = "Enter a password";
  else if (values.password.trim().length === 0) errors.password = "Password cannot be only spaces";
  else if (values.password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters`;
  else if (values.password.length > PASSWORD_MAX) errors.password = `Use ${PASSWORD_MAX} characters or fewer`;
  if (!values.confirm) errors.confirm = "Confirm your password";
  else if (values.confirm !== values.password) errors.confirm = "Passwords do not match";
  return errors;
}

/** The link's token must look like the server's opaque tokens (32–128 URL-safe characters) before it is sent. */
export function isResetToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(value);
}
