import { pathToFileURL } from 'node:url';

const statements = {
  manage_character_sheet: ['public.manage_character_sheet($1,$2,$3,$4)', 'p_action', 'p_system', 'p_resource', 'p_payload'],
  get_current_character_sheet: ['public.get_current_character_sheet($1)', 'p_system'],
  get_creation_roll_draft: ['public.get_creation_roll_draft($1,$2)', 'p_system', 'p_publication'],
  roll_creation_attribute: ['public.roll_creation_attribute($1,$2,$3,$4,$5,$6)', 'p_system', 'p_draft', 'p_revision', 'p_field', 'p_request', 'p_choice'],
  create_sheet_character: ['public.create_sheet_character($1,$2,$3,$4,$5)', 'p_system', 'p_name', 'p_attributes', 'p_template', 'p_rolls'],
  list_my_sheet_characters: ['public.list_my_sheet_characters($1)', 'p_system'],
  get_character_sheet_version: ['public.get_character_sheet_version($1,$2)', 'p_system', 'p_character'],
  get_character_sheet_record: ['public.get_character_sheet_record($1,$2)', 'p_system', 'p_character'],
};

export async function creationRollsPostgres(user, system) {
  if (process.env.RPG_E2E_CREATION_ROLLS_POSTGRES !== '1') return null;
  const { RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port, RPG_TEST_PG_MODULE: module } = process.env;
  if (!module || !/^rpg_phase5_tests_creation_rolls_e2e_[a-z0-9_]+$/.test(database ?? '')) {
    throw Error('Use a disposable creation-roll browser database.');
  }
  const { default: pg } = await import(pathToFileURL(module).href);
  const client = new pg.Client({ host: '127.0.0.1', port: Number(port), user: 'postgres', database });
  await client.connect();
  await client.query('INSERT INTO auth.users(id,email) VALUES($1,$2) ON CONFLICT DO NOTHING', [user, 'qa@example.invalid']);
  await client.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES($1,'creation-rolls-e2e','Creation rolls',$2) ON CONFLICT DO NOTHING", [system, user]);
  await client.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES($1,$2) ON CONFLICT DO NOTHING', [system, {
    version: 1, layout_mode: 'single_page', steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [{
      key: 'ancestry', label: 'Raça', type: 'single_select', presentation: 'select', position: 0,
      width: 'full', required: true, show_on_card: false,
      options: [{ label: 'Elfo', value: 'elf' }, { label: 'Humano', value: 'human' }],
    }] }],
  }]);
  await client.query('SET ROLE authenticated');
  await client.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims','{\"role\":\"authenticated\",\"aal\":\"aal2\"}',false)", [user]);
  return async (rpc, input) => {
    if (!rpc || !Object.hasOwn(statements, rpc)) return undefined;
    const [statement, ...args] = statements[rpc];
    const { rows } = await client.query(`SELECT ${statement} AS data`, args.map((arg) => input[arg] ?? null));
    return rows[0].data;
  };
}
