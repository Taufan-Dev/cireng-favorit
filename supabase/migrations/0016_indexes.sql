-- 0016_indexes.sql
-- Indexes sesuai Bagian 7.16 PRD untuk optimasi query & menghindari full table scan.

CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles (role);

CREATE INDEX IF NOT EXISTS idx_employees_employee_code
  ON public.employees (employee_code);

CREATE INDEX IF NOT EXISTS idx_employees_employment_status
  ON public.employees (employment_status);

CREATE INDEX IF NOT EXISTS idx_salary_settings_employee_effective
  ON public.salary_settings (employee_id, effective_from DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_work_date
  ON public.attendance_sessions (work_date);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_status
  ON public.attendance_sessions (status);

CREATE INDEX IF NOT EXISTS idx_attendance_records_employee_id
  ON public.attendance_records (employee_id);

CREATE INDEX IF NOT EXISTS idx_attendance_records_session_id
  ON public.attendance_records (session_id);

CREATE INDEX IF NOT EXISTS idx_attendance_records_status
  ON public.attendance_records (status);

CREATE INDEX IF NOT EXISTS idx_attendance_events_record_id
  ON public.attendance_events (attendance_record_id);

CREATE INDEX IF NOT EXISTS idx_attendance_adjustments_record_id
  ON public.attendance_adjustments (attendance_record_id);

CREATE INDEX IF NOT EXISTS idx_deduction_entries_employee_id
  ON public.deduction_entries (employee_id);

CREATE INDEX IF NOT EXISTS idx_deduction_entries_deduction_date
  ON public.deduction_entries (deduction_date);

CREATE INDEX IF NOT EXISTS idx_deduction_entries_status
  ON public.deduction_entries (status);

CREATE INDEX IF NOT EXISTS idx_payrolls_period_start
  ON public.payrolls (period_start);

CREATE INDEX IF NOT EXISTS idx_payrolls_period_end
  ON public.payrolls (period_end);

CREATE INDEX IF NOT EXISTS idx_payroll_details_payroll_id
  ON public.payroll_details (payroll_id);

CREATE INDEX IF NOT EXISTS idx_payroll_details_employee_id
  ON public.payroll_details (employee_id);

CREATE INDEX IF NOT EXISTS idx_payroll_items_payroll_detail_id
  ON public.payroll_items (payroll_detail_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id
  ON public.audit_logs (user_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id);
