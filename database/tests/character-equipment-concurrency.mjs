import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const { RPG_TEST_PG_MODULE: source, RPG_TEST_DATABASE: database, RPG_TEST_PG_PORT: port = '55449' } = process.env;
if (!source || !/^rpg_phase3_tests_f0402(?:_[a-z0-9_]+)?$/.test(database ?? '')) {
  throw Error('Use a disposable F04-02 database and a local PostgreSQL client.');
}
const { default: pg } = await import(pathToFileURL(source).href);
const clients = Array.from({ length: 3 }, () => new pg.Client({
  host: '127.0.0.1', port: Number(port), user: 'postgres', database, statement_timeout: 8000,
}));
const [admin, first, second] = clients;
const [player, system, character, itemA, itemB, stackA, stackB] = Array.from({ length: 7 }, randomUUID);
const equip = async (session, stack, receipt) => (await session.query(
  'SELECT public.change_character_equipment($1,$2,$3,$4,true) AS result',[system,character,stack,receipt],
)).rows[0].result;

try {
  await Promise.all(clients.map((client) => client.connect()));
  await admin.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',[player,player+'@example.invalid']);
  await admin.query("INSERT INTO public.game_systems(id,slug,name,owner_user_id) VALUES($1,'race-'||$1::uuid,'Equip race',$2)",[system,player]);
  await admin.query('INSERT INTO public.game_system_character_sheets(game_system_id,definition) VALUES($1,$2)',[system,{
    version:1, steps:[{key:'main',label:'Ficha',position:0,components:[]}], equipment_slots:[{key:'left',label:'Mão'}],
  }]);
  await admin.query("INSERT INTO public.characters(id,user_id,game_system_id,character_name) VALUES($1,$2,$3,'Hero')",[character,player,system]);
  for (const [item,stack] of [[itemA,stackA],[itemB,stackB]]) {
    await admin.query("INSERT INTO public.items(id,game_system_id,slug,name,item_type) VALUES($1,$2,'gear-'||$1::uuid,'Gear','equipment')",[item,system]);
    await admin.query("INSERT INTO private.item_equipment_configuration VALUES($1,'{\"slot_keys\":[\"left\"]}')",[item]);
    await admin.query('INSERT INTO public.character_inventory(id,character_id,item_id) VALUES($1,$2,$3)',[stack,character,item]);
  }
  for (const client of [first,second]) {
    await client.query('SET ROLE authenticated');
    await client.query(`SELECT set_config('request.jwt.claim.sub',$1,false),
      set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',false)`, [player]);
  }
  const receipt = randomUUID();
  await first.query('BEGIN');
  let pending;
  let accepted;
  try {
    accepted = await equip(first,stackA,receipt);
    assert.equal(accepted.status,'ok');
    pending = equip(second,stackB,randomUUID()).then((result) => ({result}),(error) => ({error}));
    const deadline = Date.now()+3000;
    while (!(await admin.query('SELECT $1::int=ANY(pg_blocking_pids($2)) AS waiting',[first.processID,second.processID])).rows[0].waiting) {
      assert.ok(Date.now()<deadline,'Second equip never waited for the character lock');
      await setTimeout(25);
    }
  } finally {
    await first.query('COMMIT');
    if (pending) await pending;
  }
  const loser = await pending;
  if (loser.error) throw loser.error;
  assert.equal(loser.result.status,'slot_occupied');
  assert.deepEqual(await equip(second,stackA,receipt),accepted);
  assert.deepEqual((await admin.query('SELECT stack_id,slot_key FROM private.character_equipped_slots WHERE character_id=$1',[character])).rows,
    [{stack_id:stackA,slot_key:'left'}]);
  assert.equal((await admin.query('SELECT sum(quantity)::int AS quantity FROM public.character_inventory WHERE character_id=$1',[character])).rows[0].quantity,2);
  console.log('Concurrent equips serialized on one slot; the replay and inventory were unchanged.');
} finally {
  await Promise.allSettled(clients.map((client) => client.end()));
}
