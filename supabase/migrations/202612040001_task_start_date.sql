-- Additive migration: a task now has a start day (when it goes on the worker's plan)
-- separate from its deadline (subtasks.due_date). Old app versions ignore the column.
-- start_date: YYYY-MM-DD (Asia/Ho_Chi_Minh), set in "Giao việc nhanh" → "Ngày bắt đầu".
alter table public.subtasks add column if not exists start_date text;
