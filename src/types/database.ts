import type {
  AttendanceSessionStatus,
  AttendanceStatus,
  DeductionStatus,
  DeductionType,
  EmploymentStatus,
  PayrollStatus,
  UserRole,
} from "./index";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AttendanceEventType = "check_in" | "check_out";
export type AttendanceEventSource = "qr_scan" | "manual";
export type PayrollItemType = "earning" | "deduction";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
          role: UserRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          email?: string;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      employees: {
        Row: {
          id: string;
          profile_id: string | null;
          employee_code: string;
          full_name: string;
          phone: string | null;
          address: string | null;
          position: string;
          join_date: string;
          employment_status: EmploymentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id?: string | null;
          employee_code: string;
          full_name: string;
          phone?: string | null;
          address?: string | null;
          position: string;
          join_date: string;
          employment_status?: EmploymentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          profile_id?: string | null;
          employee_code?: string;
          full_name?: string;
          phone?: string | null;
          address?: string | null;
          position?: string;
          join_date?: string;
          employment_status?: EmploymentStatus;
          updated_at?: string;
        };
        Relationships: [];
      };
      salary_settings: {
        Row: {
          id: string;
          employee_id: string;
          base_salary: string;
          daily_incentive: string;
          late_penalty_per_minute: string;
          effective_from: string;
          effective_until: string | null;
          notes: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          base_salary: string | number;
          daily_incentive: string | number;
          late_penalty_per_minute?: string | number;
          effective_from: string;
          effective_until?: string | null;
          notes?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          effective_until?: string | null;
          notes?: string | null;
        };
        Relationships: [];
      };
      attendance_sessions: {
        Row: {
          id: string;
          session_name: string;
          work_date: string;
          start_time: string;
          end_time: string;
          check_in_deadline: string;
          status: AttendanceSessionStatus;
          created_by: string;
          opened_at: string | null;
          closed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_name: string;
          work_date: string;
          start_time: string;
          end_time: string;
          check_in_deadline: string;
          status?: AttendanceSessionStatus;
          created_by: string;
          opened_at?: string | null;
          closed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          session_name?: string;
          work_date?: string;
          start_time?: string;
          end_time?: string;
          check_in_deadline?: string;
          status?: AttendanceSessionStatus;
          opened_at?: string | null;
          closed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      attendance_records: {
        Row: {
          id: string;
          employee_id: string;
          session_id: string;
          status: AttendanceStatus;
          check_in_at: string | null;
          check_out_at: string | null;
          late_minutes: number;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          session_id: string;
          status: AttendanceStatus;
          check_in_at?: string | null;
          check_out_at?: string | null;
          late_minutes?: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: AttendanceStatus;
          check_in_at?: string | null;
          check_out_at?: string | null;
          late_minutes?: number;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      attendance_events: {
        Row: {
          id: string;
          attendance_record_id: string;
          event_type: AttendanceEventType;
          event_time: string;
          source: AttendanceEventSource;
          token_time_step: number | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          attendance_record_id: string;
          event_type: AttendanceEventType;
          event_time: string;
          source: AttendanceEventSource;
          token_time_step?: number | null;
          created_by: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      attendance_adjustments: {
        Row: {
          id: string;
          attendance_record_id: string;
          previous_status: string;
          new_status: string;
          previous_check_in: string | null;
          new_check_in: string | null;
          previous_check_out: string | null;
          new_check_out: string | null;
          reason: string;
          adjusted_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          attendance_record_id: string;
          previous_status: string;
          new_status: string;
          previous_check_in?: string | null;
          new_check_in?: string | null;
          previous_check_out?: string | null;
          new_check_out?: string | null;
          reason: string;
          adjusted_by: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      deduction_entries: {
        Row: {
          id: string;
          employee_id: string;
          deduction_type: DeductionType;
          title: string;
          description: string;
          amount: string;
          deduction_date: string;
          payroll_period_start: string | null;
          payroll_period_end: string | null;
          status: DeductionStatus;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          deduction_type: DeductionType;
          title: string;
          description: string;
          amount: string | number;
          deduction_date: string;
          payroll_period_start?: string | null;
          payroll_period_end?: string | null;
          status?: DeductionStatus;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          employee_id?: string;
          deduction_type?: DeductionType;
          title?: string;
          description?: string;
          amount?: string | number;
          deduction_date?: string;
          payroll_period_start?: string | null;
          payroll_period_end?: string | null;
          status?: DeductionStatus;
          updated_at?: string;
        };
        Relationships: [];
      };
      payrolls: {
        Row: {
          id: string;
          period_start: string;
          period_end: string;
          status: PayrollStatus;
          total_employees: number;
          total_base_salary: string;
          total_incentive: string;
          total_deductions: string;
          grand_total: string;
          created_by: string;
          reviewed_by: string | null;
          published_by: string | null;
          published_at: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          period_start: string;
          period_end: string;
          status?: PayrollStatus;
          total_employees?: number;
          total_base_salary?: string | number;
          total_incentive?: string | number;
          total_deductions?: string | number;
          grand_total?: string | number;
          created_by: string;
          reviewed_by?: string | null;
          published_by?: string | null;
          published_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: PayrollStatus;
          total_employees?: number;
          total_base_salary?: string | number;
          total_incentive?: string | number;
          total_deductions?: string | number;
          grand_total?: string | number;
          reviewed_by?: string | null;
          published_by?: string | null;
          published_at?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      payroll_details: {
        Row: {
          id: string;
          payroll_id: string;
          employee_id: string;
          base_salary_snapshot: string;
          daily_incentive_snapshot: string;
          eligible_days: number;
          total_late_minutes: number;
          total_base_salary: string;
          total_incentive: string;
          total_deductions: string;
          net_salary: string;
          calculation_snapshot: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          payroll_id: string;
          employee_id: string;
          base_salary_snapshot: string | number;
          daily_incentive_snapshot: string | number;
          eligible_days?: number;
          total_late_minutes?: number;
          total_base_salary: string | number;
          total_incentive: string | number;
          total_deductions: string | number;
          net_salary: string | number;
          calculation_snapshot?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          base_salary_snapshot?: string | number;
          daily_incentive_snapshot?: string | number;
          eligible_days?: number;
          total_late_minutes?: number;
          total_base_salary?: string | number;
          total_incentive?: string | number;
          total_deductions?: string | number;
          net_salary?: string | number;
          calculation_snapshot?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      payroll_items: {
        Row: {
          id: string;
          payroll_detail_id: string;
          deduction_entry_id: string | null;
          item_type: PayrollItemType;
          category: string;
          title: string;
          description: string;
          quantity: string;
          unit_amount: string;
          amount: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          payroll_detail_id: string;
          deduction_entry_id?: string | null;
          item_type: PayrollItemType;
          category: string;
          title: string;
          description: string;
          quantity?: string | number;
          unit_amount: string | number;
          amount: string | number;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          old_values: Json | null;
          new_values: Json | null;
          description: string;
          ip_address: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          old_values?: Json | null;
          new_values?: Json | null;
          description: string;
          ip_address?: string | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      employee_schedules: {
        Row: {
          id: string;
          employee_id: string;
          day_of_week: number;
          shift_start: string;
          shift_end: string;
          grace_minutes: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          day_of_week: number;
          shift_start: string;
          shift_end: string;
          grace_minutes?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          day_of_week?: number;
          shift_start?: string;
          shift_end?: string;
          grace_minutes?: number;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      payroll_policies: {
        Row: {
          id: string;
          policy_key: string;
          policy_name: string;
          policy_value: Json;
          description: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          policy_key: string;
          policy_name: string;
          policy_value: Json;
          description?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          policy_name?: string;
          policy_value?: Json;
          description?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      payroll_revisions: {
        Row: {
          id: string;
          payroll_id: string;
          revision_number: number;
          reason: string;
          previous_snapshot: Json;
          revised_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          payroll_id: string;
          revision_number: number;
          reason: string;
          previous_snapshot: Json;
          revised_by: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      qr_token_nonces: {
        Row: {
          id: string;
          employee_id: string;
          session_id: string;
          event_type: AttendanceEventType;
          token_time_step: number;
          consumed_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          session_id: string;
          event_type: AttendanceEventType;
          token_time_step: number;
          consumed_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      daily_earnings: {
        Row: {
          id: string;
          employee_id: string;
          work_date: string;
          entry_type: "daily_incentive" | "daily_bonus" | "extra_earning";
          title: string;
          description: string | null;
          daily_wage_override: string | null;
          amount: string;
          status: "pending" | "applied" | "void";
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          work_date: string;
          entry_type: "daily_incentive" | "daily_bonus" | "extra_earning";
          title: string;
          description?: string | null;
          daily_wage_override?: string | number | null;
          amount: string | number;
          status?: "pending" | "applied" | "void";
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          work_date?: string;
          entry_type?: "daily_incentive" | "daily_bonus" | "extra_earning";
          title?: string;
          description?: string | null;
          daily_wage_override?: string | number | null;
          amount?: string | number;
          status?: "pending" | "applied" | "void";
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_my_role: {
        Args: Record<string, never>;
        Returns: UserRole | null;
      };
      get_my_employee_id: {
        Args: Record<string, never>;
        Returns: string | null;
      };
    };
    Enums: {
      user_role: UserRole;
      employment_status: EmploymentStatus;
      attendance_session_status: AttendanceSessionStatus;
      attendance_status: AttendanceStatus;
      attendance_event_type: AttendanceEventType;
      attendance_event_source: AttendanceEventSource;
      deduction_type: DeductionType;
      deduction_status: DeductionStatus;
      payroll_status: PayrollStatus;
      payroll_item_type: PayrollItemType;
    };
    CompositeTypes: Record<string, never>;
  };
}
