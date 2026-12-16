const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const ChessEngineComparison = require('../engine-comparison.js');

function engineContext(){
  const messages = [];
  const context = {
    ChessEngineComparison, engineHelpEnabled:true, engineAdviceGeneration:1,
    engineJob:{owner:'tryline',phase:'flushing',fen:'position w',depth:12,adviceGeneration:1},
    game:{moves:()=>['e4','d4','c4','e3']}, tryLineInfo:{}, tryLineJobMatches:()=>true,
    engine:{postMessage:message=>messages.push(message)}, engineIsWorking:()=>false,
    document:{getElementById:()=>({})}, messages
  };
  vm.createContext(context);
  for(const [name,next] of [['evaluationForFen','renderTryLine'],['parseEngineInfo','handleEngineLine'],['handleEngineLine','initEngine']]){
    const start=html.indexOf('  function '+name+'(');
    const end=html.indexOf(next==='initEngine'?'  async function initEngine(':'  function '+next+'(',start);
    vm.runInContext(html.slice(start,end),context);
  }
  return context;
}

test('secondary variations cannot replace the move or score supplied to the coach',()=>{
  const ctx=engineContext();
  ctx.handleEngineLine('readyok');
  ctx.handleEngineLine('info depth 12 multipv 1 score cp 23 pv e2e3 c8f5');
  ctx.handleEngineLine('info depth 12 multipv 2 score cp 21 pv g1f3 c8f5');
  ctx.handleEngineLine('info depth 12 multipv 3 score cp 18 pv c2c3 e7e6');
  assert.equal(ctx.engineJob.ranks.size,3);
  assert.equal(ctx.tryLineInfo.score,23);
  assert.equal(ctx.tryLineInfo.pv.join(' '),'e2e3 c8f5');
});

test('duplicate ready signals cannot restart a search and live analysis resets to one line',()=>{
  const ctx=engineContext();
  ctx.handleEngineLine('readyok');
  ctx.handleEngineLine('readyok');
  assert.deepEqual(ctx.messages,['setoption name MultiPV value 3','position fen position w','go depth 12']);
  ctx.engineJob={owner:'live',phase:'flushing',fen:'next w',depth:12};
  ctx.handleEngineLine('readyok');
  assert.equal(ctx.messages[3],'setoption name MultiPV value 1');
});
