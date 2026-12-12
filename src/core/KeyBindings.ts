export const hotbarSlots=['slot1','slot2','slot3','slot4','slot5','slot6','slot7','slot8','slot9'] as const;

export const controlGroups=[
  {label:'Move',rows:[
    ['forward','Move Forward','KeyW','ArrowUp'],
    ['left','Move Left','KeyA','ArrowLeft'],
    ['back','Move Back','KeyS','ArrowDown'],
    ['right','Move Right','KeyD','ArrowRight'],
    ['jump','Jump / Fly Up','Space'],
    ['sneak','Sneak / Fly Down','ShiftLeft','ShiftRight'],
    ['sprint','Sprint','ControlLeft','ControlRight'],
  ]},
  {label:'World and View',rows:[
    ['attack','Attack / Break','Mouse0'],
    ['use','Use / Place Block','Mouse2'],
    ['pick','Pick Block','Mouse1'],
    ['inventory','Inventory','KeyE'],
    ['perspective','Perspective','F5','KeyV'],
    ['debug','Debug Overlay','F3'],
  ]},
  {label:'Hotbar',rows:[
    ...hotbarSlots.map((action,index)=>[action,'Hotbar Slot {slot}',`Digit${index+1}`] as const),
    ['previousSlot','Previous Hotbar Slot','WheelUp'],
    ['nextSlot','Next Hotbar Slot','WheelDown'],
  ]},
] as const;

export type ControlAction=typeof controlGroups[number]['rows'][number][0];
const defaults=new Map<ControlAction,readonly string[]>();
for(const group of controlGroups)for(const [action,,...inputs] of group.rows)defaults.set(action,inputs);

export function isBindingCode(value:unknown):value is string{
  return typeof value==='string'&&/^[A-Z][A-Za-z0-9]{0,31}$/.test(value)&&value!=='Escape'&&value!=='Unidentified';
}

export function mouseInput(button:number){return button>=0&&button<=4?`Mouse${button}`:undefined;}

export class KeyBindings {
  private bindings=new Map(defaults);
  private byInput=new Map<string,ControlAction[]>();

  constructor(saved:unknown=null){
    if(saved&&typeof saved==='object')for(const action of defaults.keys()){
      const input=(saved as Record<string,unknown>)[action];
      if(input===null||isBindingCode(input))this.setBinding(action,input);
    }
    this.index();
  }

  codes(action:ControlAction){return this.bindings.get(action)!;}
  actions(input:string):readonly ControlAction[]{return this.byInput.get(input)??[];}
  held(action:ControlAction,inputs:ReadonlySet<string>){return this.codes(action).some(input=>inputs.has(input));}
  isDefault(action:ControlAction){return this.codes(action)===defaults.get(action);}

  bind(action:ControlAction,input:string|null){
    if(input!==null&&!isBindingCode(input))return;
    this.setBinding(action,input);
    this.index();
  }

  reset(action?:ControlAction){
    if(action)this.bindings.set(action,defaults.get(action)!);
    else this.bindings=new Map(defaults);
    this.index();
  }

  toJSON(){
    const saved:Partial<Record<ControlAction,string|null>>={};
    for(const [action,inputs] of this.bindings)if(!this.isDefault(action))saved[action]=inputs[0]??null;
    return saved;
  }

  private setBinding(action:ControlAction,input:string|null){
    const original=defaults.get(action)!;
    this.bindings.set(action,input===null?[]:original.length===1&&original[0]===input?original:[input]);
  }

  private index(){
    this.byInput.clear();
    for(const [action,inputs] of this.bindings)for(const input of inputs){
      const actions=this.byInput.get(input);
      if(actions)actions.push(action);
      else this.byInput.set(input,[action]);
    }
  }
}
