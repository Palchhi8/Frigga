const { z } = require('zod');
const { isPrivateHost } = require('../utils/urlCheck');

const monitorSchema = z.object({
  name: z.string().min(1).max(100),
  url: z.string().url().refine((url) => !isPrivateHost(url), {
    message: 'Private or local URLs are not allowed',
  }),
  intervalMinutes: z.number().int().min(1).max(60),
});

module.exports = monitorSchema;