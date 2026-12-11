/** Organiser profile router (ORG-001). */

import { TRPCError } from "@trpc/server";
import { ZodError, z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import {
  ProfileError,
  getProfileForUser,
  updateProfileForUser,
} from "../lib/organiser-profile";
import {
  ConnectError,
  getPayoutSettings,
  payoutDashboardUrl,
  refreshPayoutAccount,
  startPayoutOnboarding,
} from "../lib/connect";
import {
  TeamError,
  addTeamMember,
  listTeam,
  removeTeamMember,
  updateTeamMember,
} from "../lib/team";
import { PromoterError, addPromoter, getPromoterReport, updatePromoter } from "../lib/promoters";

async function teamCall<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof TeamError)
      throw new TRPCError({ code: err.code, message: err.message });
    throw err;
  }
}

async function promoterCall<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof PromoterError)
      throw new TRPCError({ code: err.code, message: err.message });
    throw err;
  }
}

async function connectCall<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ConnectError)
      throw new TRPCError({ code: err.code, message: err.message });
    throw err;
  }
}

export const organiserRouter = createTRPCRouter({
  profile: protectedProcedure.query(async ({ ctx }) => {
    const profile = await getProfileForUser(ctx.userId);
    if (!profile)
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "No tienes un perfil de organizador",
      });
    return profile;
  }),

  // Loose input here; profileInputSchema runs inside so its first Spanish message
  // reaches the form instead of tRPC's raw list of Zod issues.
  updateProfile: protectedProcedure
    .input(
      z.object({
        organiserName: z.string().max(500),
        bio: z.string().max(5000).nullable(),
        logoUrl: z.string().max(2000).nullable(),
        slug: z.string().max(200),
        brandColor: z.string().max(20).nullable().optional(),
        coverImageUrl: z.string().max(2000).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        return await updateProfileForUser(ctx.userId, input);
      } catch (err) {
        if (err instanceof ProfileError)
          throw new TRPCError({ code: err.code, message: err.message });
        if (err instanceof ZodError)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: err.issues[0]?.message,
          });
        throw err;
      }
    }),

  // PAY-005: payouts to the organiser's bank through Stripe Connect.
  payouts: protectedProcedure.query(({ ctx }) =>
    connectCall(() => getPayoutSettings(ctx.userId)),
  ),

  /** Returns the Stripe-hosted onboarding URL to redirect to. */
  startPayoutOnboarding: protectedProcedure.mutation(async ({ ctx }) => ({
    url: await connectCall(() => startPayoutOnboarding(ctx.userId)),
  })),

  /** Called when the organiser comes back from Stripe. */
  refreshPayouts: protectedProcedure.mutation(({ ctx }) =>
    connectCall(() => refreshPayoutAccount(ctx.userId)),
  ),

  payoutDashboard: protectedProcedure.mutation(async ({ ctx }) => ({
    url: await connectCall(() => payoutDashboardUrl(ctx.userId)),
  })),

  // ORG-005: team members and their roles.
  team: protectedProcedure.query(({ ctx }) =>
    teamCall(() => listTeam(ctx.userId)),
  ),

  addTeamMember: protectedProcedure
    .input(z.object({ email: z.string().email("Escribe un correo válido.").max(320), role: z.string().max(20) }))
    .mutation(({ ctx, input }) =>
      teamCall(() => addTeamMember(ctx.userId, input.email, input.role)),
    ),

  updateTeamMember: protectedProcedure
    .input(z.object({ memberId: z.number().int().positive(), role: z.string().max(20) }))
    .mutation(({ ctx, input }) =>
      teamCall(() => updateTeamMember(ctx.userId, input.memberId, input.role)),
    ),

  removeTeamMember: protectedProcedure
    .input(z.object({ memberId: z.number().int().positive() }))
    .mutation(({ ctx, input }) =>
      teamCall(() => removeTeamMember(ctx.userId, input.memberId)),
    ),

  // RRPP-001: promoters with their own ?rp= link and commission.
  promoters: protectedProcedure.query(({ ctx }) =>
    promoterCall(() => getPromoterReport(ctx.userId)),
  ),

  addPromoter: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(2, "Escribe el nombre del RRPP.").max(80),
        code: z.string().trim().max(20),
        commissionPercent: z.number().int().min(0).max(50),
      }),
    )
    .mutation(({ ctx, input }) => promoterCall(() => addPromoter(ctx.userId, input))),

  updatePromoter: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        commissionPercent: z.number().int().min(0).max(50).optional(),
        active: z.boolean().optional(),
      }),
    )
    .mutation(({ ctx, input }) => promoterCall(() => updatePromoter(ctx.userId, input))),
});
