import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BillingStore,
  CheckoutAttemptRecord,
  ExistingSubscriptionRecord,
  SubscriptionInsertRecord,
} from "./payments";

export function createSupabaseBillingStore(admin: SupabaseClient): BillingStore {
  return {
    async getCheckoutAttempt(reference: string) {
      const { data, error } = await admin
        .from("checkout_attempts")
        .select(
          "reference, user_id, suite_id, provider, expected_amount_naira, currency, status, provider_tx_ref",
        )
        .eq("reference", reference)
        .maybeSingle();

      if (error || !data) {
        return null;
      }
      return data as CheckoutAttemptRecord;
    },

    async markCheckoutCompleted(reference: string, providerTxRef: string) {
      const { error } = await admin
        .from("checkout_attempts")
        .update({
          status: "completed",
          provider_tx_ref: providerTxRef,
          updated_at: new Date().toISOString(),
        })
        .eq("reference", reference);

      if (error) {
        throw new Error(`Failed to mark checkout completed: ${error.code ?? "db_error"}`);
      }
    },

    async getLatestSubscriptionForSuite(userId: string, suiteId: string) {
      const { data, error } = await admin
        .from("subscriptions")
        .select("id, current_period_end, status")
        .eq("user_id", userId)
        .eq("suite_id", suiteId)
        .order("current_period_end", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) {
        return null;
      }
      return data as ExistingSubscriptionRecord;
    },

    async insertSubscriptionIdempotent(record: SubscriptionInsertRecord) {
      const { error } = await admin.from("subscriptions").insert(record);

      if (!error) {
        return { inserted: true };
      }

      if (error.code === "23505") {
        return { inserted: false, conflict: true };
      }

      throw new Error(`Failed to insert subscription: ${error.code ?? "db_error"}`);
    },
  };
}
