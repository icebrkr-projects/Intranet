import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://zkhwexbzoqkznkcqodgo.supabase.co";
const supabaseKey = "sb_publishable_U1krQv38YnO-fS-W4Z-Tnw_yrDeXI5w";

export const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;