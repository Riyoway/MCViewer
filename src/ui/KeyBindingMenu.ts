import {controlGroups,hotbarSlots,isBindingCode,mouseInput,type ControlAction,type KeyBindings} from '../core/KeyBindings';
import {setLiteral,setText,t} from './Language';

const storageKey='viewer-key-bindings';
const inputNames:Record<string,string>={
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
  ShiftLeft:'L Shift',ShiftRight:'R Shift',ControlLeft:'L Ctrl',ControlRight:'R Ctrl',
  AltLeft:'L Alt',AltRight:'R Alt',MetaLeft:'L Meta',MetaRight:'R Meta',
  Mouse0:'Left Mouse',Mouse1:'Middle Mouse',Mouse2:'Right Mouse',Mouse3:'Mouse 4',Mouse4:'Mouse 5',
  WheelUp:'Wheel Up',WheelDown:'Wheel Down',
  Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',
  Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',IntlYen:'¥',IntlRo:'ろ',
};
function inputName(input:string){return inputNames[input]?t(inputNames[input]):input.replace(/^(Key|Digit)(?=[A-Z0-9]$)/,'').replace(/^Numpad/,'Num ');}
function bindingNames(codes:readonly string[]){
  if(codes[0]==='ShiftLeft'&&codes[1]==='ShiftRight')return ['Shift'];
  if(codes[0]==='ControlLeft'&&codes[1]==='ControlRight')return ['Ctrl'];
  return codes.length?codes.map(inputName):[t('Unbound')];
}

export function savedBindings():unknown{
  try{return JSON.parse(localStorage.getItem(storageKey)??'null');}catch{return null;}
}

interface BindingRow {
  name:()=>string;
  key:HTMLButtonElement;
  reset:HTMLButtonElement;
  conflict:HTMLSpanElement;
}

export class KeyBindingMenu {
  private rows=new Map<ControlAction,BindingRow>();
  private editing?:ControlAction;
  private skipClick=false;
  private status:HTMLElement;
  private resetAll:HTMLButtonElement;

  constructor(root:HTMLElement,private readonly bindings:KeyBindings){
    const list=root.querySelector<HTMLElement>('#control-bindings')!;
    this.status=root.querySelector<HTMLElement>('#binding-prompt')!;
    this.resetAll=root.querySelector<HTMLButtonElement>('#reset-key-bindings')!;
    this.resetAll.onclick=()=>{this.reset();root.querySelector<HTMLElement>('#controls-back')!.focus();};
    for(const group of controlGroups){
      const section=document.createElement('section'),heading=document.createElement('h3');
      setText(heading,group.label);section.append(heading);list.append(section);
      for(const [action,label] of group.rows){
        const row=document.createElement('div'),caption=document.createElement('span'),conflict=document.createElement('span');
        const key=document.createElement('button'),reset=document.createElement('button');
        row.className='binding-row';caption.className='binding-caption';conflict.className='binding-conflict';
        conflict.textContent='!';conflict.setAttribute('aria-hidden','true');
        const slot=hotbarSlots.findIndex(id=>id===action),params=slot>=0?{slot:slot+1}:undefined;
        setText(caption,label,params);setText(reset,'Reset');
        key.className='binding-key';key.type=reset.type='button';key.dataset.rebind=action;
        key.onclick=()=>{this.editing=action;this.refresh();};
        reset.onclick=()=>{this.reset(action);key.focus();};
        row.append(caption,conflict,key,reset);section.append(row);
        this.rows.set(action,{name:()=>t(label,params),key,reset,conflict});
      }
    }
    window.addEventListener('keydown',event=>{
      if(root.hidden||!this.editing)return;
      event.stopImmediatePropagation();
      if(event.isComposing||event.repeat)return;
      event.preventDefault();
      if(event.code==='Escape')this.assign(null);
      else if(isBindingCode(event.code))this.assign(event.code);
    },true);
    root.addEventListener('pointerdown',event=>{
      this.skipClick=false;
      if(!this.editing||event.pointerType!=='mouse')return;
      const target=(event.target as HTMLElement).closest('button,label,input');
      if(event.button===0&&target&&target!==this.rows.get(this.editing)?.key)return;
      const input=mouseInput(event.button);
      if(!input)return;
      event.preventDefault();
      event.stopPropagation();
      this.skipClick=event.button===0;
      this.assign(input);
    },true);
    root.addEventListener('click',event=>{
      if(!this.skipClick)return;
      this.skipClick=false;
      if(!event.detail)return;
      event.preventDefault();event.stopImmediatePropagation();
    },true);
    root.addEventListener('contextmenu',event=>event.preventDefault());
    root.addEventListener('auxclick',event=>event.preventDefault());
    this.refresh();
  }

  close(){this.editing=undefined;this.refresh();}
  reset(action?:ControlAction){this.bindings.reset(action);this.save();}

  private assign(input:string|null){
    const action=this.editing!;
    this.bindings.bind(action,input);
    this.save();
    this.rows.get(action)!.key.focus();
  }

  private save(){
    try{localStorage.setItem(storageKey,JSON.stringify(this.bindings));}catch{/* private mode */}
    this.close();
  }

  private refresh(){
    let changed=false;
    for(const [action,{name,key,reset,conflict}] of this.rows){
      const codes=this.bindings.codes(action);
      const conflicts=new Set(codes.flatMap(input=>this.bindings.actions(input)).filter(other=>other!==action));
      const warning=conflicts.size?t('Also assigned to {actions}',{actions:[...conflicts].map(other=>this.rows.get(other)!.name()).join(', ')}):'';
      const active=this.editing===action,labels=bindingNames(codes);
      key.toggleAttribute('data-listening',active);key.toggleAttribute('data-conflict',!!warning);key.title=warning||labels.join(' / ');
      key.setAttribute('aria-label',t('Change {action}: {keys}',{action:name(),keys:labels.join(' / ')})+(warning?`. ${warning}`:''));
      key.setAttribute('aria-pressed',String(active));
      setLiteral(key,active?'...':labels.join(' / '));
      conflict.hidden=!warning;
      reset.setAttribute('aria-label',t('Reset {action}',{action:name()}));
      reset.disabled=this.bindings.isDefault(action);
      changed ||= !reset.disabled;
    }
    this.resetAll.disabled=!changed;
    setText(this.status,this.editing?'Press a key or mouse button.':'Select a binding to change it.');
    this.status.nextElementSibling!.toggleAttribute('hidden',!this.editing);
  }
}
