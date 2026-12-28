import {expect,it} from 'vitest';
import {chatOptions} from '../src/features/chats/chat-suggestions';
it('completes duels with multiword mentions and omits the active character',()=>{
 const directory = {commands:[{name:'/x1',effect:'duel' as const}],participants:[{id:'me',name:'Luz',role:'user'},{id:'2',name:'Luna Azul',role:'user'}]};
 const options=(value:string)=>chatOptions({directory,value,characterId:'me'}).map(row=>row.value);
 expect(options('/x')).toEqual(['/x1 @']);
 expect(options('/x1 @lu')).toEqual(['/x1 @Luna Azul ']);
 expect(options('Oi @Luna A')).toEqual(['Oi @Luna Azul ']);
 expect(options('email@')).toEqual([]);
});
