const { z } = require('zod');

const emailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .regex(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i, { message: 'Enter a valid email address' });

const registerSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(2, { message: 'Name must be at least 2 characters' }).max(100),
  email: emailSchema,
  password: z.string({ required_error: 'Password is required' }).min(6, { message: 'Password must be at least 6 characters' }).max(100),
});

const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).min(1, { message: 'Email is required' }),
  password: z.string({ required_error: 'Password is required' }).min(1, { message: 'Password is required' }),
});

module.exports = {
  registerSchema,
  loginSchema,
};
