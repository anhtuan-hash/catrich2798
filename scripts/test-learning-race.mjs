import assert from 'node:assert/strict';
import {newRoom,transition,publicRoom,SAMPLE,validateQuestions} from '../src/features/learning-race/model.mjs';
let s=newRoom(SAMPLE,4,25);assert.equal(s.phase,'lobby');s.host='PRIVATE';
s=transition(s,'join',{team:0,token:'TOKEN'},0);
assert.throws(()=>transition(s,'join',{team:0,token:'B'},0));
s=transition(s,'start',{},1000);
assert.equal(publicRoom(s).question.correct,undefined);
assert(!JSON.stringify(publicRoom(s)).includes('PRIVATE'));assert(!JSON.stringify(publicRoom(s)).includes('TOKEN'));
s=transition(s,'answer',{team:0,index:0,answer:0},2000);assert.equal(s.teams[0].score,100);assert.equal(publicRoom(s).teams[0].score,0);
assert.throws(()=>transition(s,'answer',{team:0,index:0,answer:0},3000));assert.throws(()=>transition(s,'answer',{team:1,index:0,answer:0},27000));
assert.throws(()=>transition(s,'answer',{team:1,index:1,answer:0},3000));
s=transition(s,'pause',{},3000);assert.throws(()=>transition(s,'answer',{team:1,index:0,answer:0},3001));s=transition(s,'resume',{},8000);
s=transition(s,'reveal');assert.equal(publicRoom(s).question.correct,0);assert.equal(publicRoom(s).teams[0].score,100);
s=transition(s,'next',{},9000);assert.equal(s.index,1);assert.equal(publicRoom(s).question.correct,undefined);
s=transition(s,'answer',{team:1,index:1,answer:0},10000);assert.equal(s.teams[1].score,0);s=transition(s,'reveal');s=transition(s,'finish');assert.equal(s.phase,'finished');
assert.throws(()=>newRoom(SAMPLE,11));assert.throws(()=>validateQuestions([{stem:'a',options:['b'],correct:0}]));
assert.equal(newRoom(SAMPLE,10).teams.length,10);console.log('Learning Race: room lifecycle, secrecy, stale/late/duplicate answers, pause/resume, validation PASS');

import {stageTeams,rankedTeams,questionStats,parseQuestionTSV} from '../src/features/learning-race/model.mjs';
let v=transition(newRoom(SAMPLE,4,25),'start',{},1000);
v=transition(v,'answer',{team:0,index:0,answer:0},2000);
v=transition(v,'answer',{team:1,index:0,answer:1},2000);
assert.equal(stageTeams(publicRoom(v,true))[0].score,0,'projector hides answer correctness during race');
assert.equal(stageTeams(publicRoom(transition(v,'reveal'),true))[0].score,100);
assert.deepEqual(rankedTeams([{id:0,score:100},{id:1,score:100},{id:2,score:0}]).map(t=>t.rank),[1,1,3]);
assert.deepEqual(questionStats(v.teams,1),[{index:0,answered:2,correct:1,wrong:1,missing:2}]);
assert.equal(parseQuestionTSV('Question\tA\tB\tC\tD\tCorrect\tExplanation\nHello?\tAye\tBye\tHi\tNo\tC\tGreeting')[0].correct,2);
assert.throws(()=>parseQuestionTSV('bad\trow'));assert.throws(()=>validateQuestions([null]));
console.log('1.1: delayed reveal, tie ranks, response analysis, spreadsheet paste PASS');

import {strokePose,strokeSpeed,advancePhase,WATER_Y,FRAME_COUNT} from '../src/features/learning-race/rowing-motion.mjs';
assert.equal(FRAME_COUNT,40);
assert.equal(strokePose(0).lean,strokePose(1).lean);
assert(strokePose(.13).contact>.9);
assert(strokePose(.79).bladeY<WATER_Y&&strokePose(.79).contact===0);
for(let i=0;i<1000;i++){const x=strokePose(i/1000);assert(Number.isFinite(x.lowerX));assert(x.contact>=0&&x.contact<=1);assert(Math.abs((x.lowerX-x.gripX)-.36*(x.bladeX-x.gripX))<1e-8);}
assert.equal(strokeSpeed('paused',true,true),0);assert.equal(strokeSpeed('active',true,false),0);assert.equal(strokeSpeed('active',true,true,true),0);assert(strokeSpeed('reveal',true,true)>strokeSpeed('active',false,true));
assert(advancePhase(.99,1,.05)<.1);assert(Math.abs(advancePhase(.5,0,10)-.5)<1e-8);
console.log('1.2: continuous posture, shared grip geometry, water contact, pause/offscreen/reduced motion PASS');
