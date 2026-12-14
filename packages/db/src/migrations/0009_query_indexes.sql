CREATE INDEX "login_codes_email_index" ON "login_codes" USING btree ("email");--> statement-breakpoint
CREATE INDEX "passkeys_user_id_index" ON "passkeys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "payments_user_id_created_at_index" ON "payments" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "payments_pending_index" ON "payments" USING btree ("created_at") WHERE "payments"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "update_deliveries_attempted_at_index" ON "update_deliveries" USING btree ("attempted_at");--> statement-breakpoint
CREATE INDEX "update_deliveries_pending_index" ON "update_deliveries" USING btree ("created_at") WHERE "update_deliveries"."status" = 'pending';