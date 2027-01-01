import { Prisma } from '@prisma/client';

export const PoaSecurityInclude = Prisma.validator<Prisma.PoaInclude>()({
  centro: {
    include: { jefa: true },
  },
});
