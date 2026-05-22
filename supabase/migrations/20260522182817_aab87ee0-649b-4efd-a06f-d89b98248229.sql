
-- carrier_payments: super_admin only
DROP POLICY IF EXISTS cp_sel ON public.carrier_payments;
CREATE POLICY cp_sel ON public.carrier_payments FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- company_expenses: super_admin only
DROP POLICY IF EXISTS exp_sel ON public.company_expenses;
CREATE POLICY exp_sel ON public.company_expenses FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()) AND deleted_at IS NULL);

-- expense_files: super_admin only
DROP POLICY IF EXISTS ef_sel ON public.expense_files;
CREATE POLICY ef_sel ON public.expense_files FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- customer_invoices: super_admin or owning dispatcher
DROP POLICY IF EXISTS ci_sel ON public.customer_invoices;
CREATE POLICY ci_sel ON public.customer_invoices FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()) OR dispatcher_id = auth.uid());

-- payment_history: super_admin or dispatcher owning the parent invoice
DROP POLICY IF EXISTS phist_sel ON public.payment_history;
CREATE POLICY phist_sel ON public.payment_history FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (invoice_kind = 'customer' AND EXISTS (
      SELECT 1 FROM public.customer_invoices ci
      WHERE ci.id = payment_history.invoice_id AND ci.dispatcher_id = auth.uid()
    ))
    OR (invoice_kind = 'carrier' AND EXISTS (
      SELECT 1 FROM public.carrier_payments cp
      WHERE cp.id = payment_history.invoice_id AND cp.dispatcher_id = auth.uid()
    ))
  );

-- invoice_documents: super_admin or owning dispatcher
DROP POLICY IF EXISTS idocs_sel ON public.invoice_documents;
CREATE POLICY idocs_sel ON public.invoice_documents FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (invoice_kind = 'customer' AND EXISTS (
      SELECT 1 FROM public.customer_invoices ci
      WHERE ci.id = invoice_documents.invoice_id AND ci.dispatcher_id = auth.uid()
    ))
    OR (invoice_kind = 'carrier' AND EXISTS (
      SELECT 1 FROM public.carrier_payments cp
      WHERE cp.id = invoice_documents.invoice_id AND cp.dispatcher_id = auth.uid()
    ))
  );

-- invoice_notes: super_admin, author, or owning dispatcher
DROP POLICY IF EXISTS inotes_sel ON public.invoice_notes;
CREATE POLICY inotes_sel ON public.invoice_notes FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR author_user_id = auth.uid()
    OR (invoice_kind = 'customer' AND EXISTS (
      SELECT 1 FROM public.customer_invoices ci
      WHERE ci.id = invoice_notes.invoice_id AND ci.dispatcher_id = auth.uid()
    ))
    OR (invoice_kind = 'carrier' AND EXISTS (
      SELECT 1 FROM public.carrier_payments cp
      WHERE cp.id = invoice_notes.invoice_id AND cp.dispatcher_id = auth.uid()
    ))
  );

-- invoice_reminders: super_admin or owning dispatcher
DROP POLICY IF EXISTS irem_sel ON public.invoice_reminders;
CREATE POLICY irem_sel ON public.invoice_reminders FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (invoice_kind = 'customer' AND EXISTS (
      SELECT 1 FROM public.customer_invoices ci
      WHERE ci.id = invoice_reminders.invoice_id AND ci.dispatcher_id = auth.uid()
    ))
    OR (invoice_kind = 'carrier' AND EXISTS (
      SELECT 1 FROM public.carrier_payments cp
      WHERE cp.id = invoice_reminders.invoice_id AND cp.dispatcher_id = auth.uid()
    ))
  );
