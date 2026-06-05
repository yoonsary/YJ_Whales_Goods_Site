import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://xzkrnqlkgkbonfkmzgry.supabase.co'
const supabaseAnonKey = 'sb_publishable_B2CutVLS55YK2Q4pbV7t7Q_KMGY_lb2'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
