drop trigger if exists user_to_checkin_user on auth.users;

CREATE TRIGGER user_to_checkin_user
AFTER UPDATE OR INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.create_user_data();