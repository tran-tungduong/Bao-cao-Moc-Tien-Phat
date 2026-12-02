-- Additive migration: new optional fields for the new entry workflows.
-- Does not modify or delete existing business data; old app versions ignore the columns.
--
-- projects.info   : { customer, phone, address, leadId, startDate } entered in "Công trình mới".
-- subtasks.due_date: YYYY-MM-DD (Asia/Ho_Chi_Minh) deadline of one task, set in "Giao việc nhanh".
alter table public.projects add column if not exists info jsonb not null default '{}'::jsonb;
alter table public.subtasks add column if not exists due_date text;
