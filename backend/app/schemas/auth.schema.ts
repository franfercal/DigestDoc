// backend/app/schemas/auth.schema.ts
import { z } from 'zod/v4'

export const emailField = z
  .email({ error: 'El formato del email no es válido' })
  .toLowerCase()
  .trim()

export const passwordField = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(8,  { error: 'La contraseña debe tener al menos 8 caracteres' })
  .max(72, { error: 'La contraseña no puede superar 72 caracteres' })  // límite de bcrypt
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    { error: 'La contraseña debe contener al menos una mayúscula, una minúscula y un número' }
  )

// Login |POST /api/auth/login | Body esperado: { email, password }

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string({ error: 'La contraseña es obligatoria' })
    .min(1, { error: 'La contraseña es obligatoria' }),
})

export type LoginDto = z.infer<typeof loginSchema>

// Registro |POST /api/auth/register | Body esperado: { name, email, password, confirmPassword }

export const registerSchema = z
  .object({
    name: z
      .string({ error: 'El nombre es obligatorio' })
      .min(2,   { error: 'El nombre debe tener al menos 2 caracteres' })
      .max(100, { error: 'El nombre no puede superar 100 caracteres' })
      .trim(),
    email:           emailField,
    password:        passwordField,
    confirmPassword: z
      .string({ error: 'Confirma tu contraseña' })
      .min(1, { error: 'Confirma tu contraseña' }),
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      message: 'Las contraseñas no coinciden',
      path: ['confirmPassword'],
    }
  )

export type RegisterDto = z.infer<typeof registerSchema>

// Refresh token |POST /api/auth/refresh | Body esperado: { refreshToken }

export const refreshTokenSchema = z.object({
  refreshToken: z
    .string({ error: 'El refresh token es obligatorio' })
    .min(1, { error: 'El refresh token no puede estar vacío' }),
})

export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>

// Cambio de contraseña |POST /api/auth/change-password | Body esperado: { currentPassword, newPassword, confirmNewPassword }

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: 'La contraseña actual es obligatoria' })
      .min(1, { error: 'La contraseña actual es obligatoria' }),
    newPassword:        passwordField,
    confirmNewPassword: z
      .string({ error: 'Confirma tu nueva contraseña' })
      .min(1, { error: 'Confirma tu nueva contraseña' }),
  })
  .refine(
    (data) => data.newPassword === data.confirmNewPassword,
    {
      message: 'Las contraseñas no coinciden',
      path: ['confirmNewPassword'],
    }
  )
  .refine(
    (data) => data.currentPassword !== data.newPassword,
    {
      message: 'La nueva contraseña debe ser diferente a la actual',
      path: ['newPassword'],
    }
  )

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>