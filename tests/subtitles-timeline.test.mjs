import test from 'node:test';
import assert from 'node:assert/strict';
import {subtitleFile} from '../app/server/export/native.mjs';

// Captions on the master timeline: each sequence cue is shifted by its shot's start, and blank or zero-length cues are dropped.
test('sequence captions are placed on the master timeline and blank or empty cues are dropped',()=>{
  const timeline=[
    {start:0,seconds:4,sequence:{cues:[{start:0.5,end:2,text:'Hello there'},{start:1,end:1,text:'zero length'},{start:2,end:3,text:'   '}]}},
    {start:4,seconds:4,sequence:{cues:[{start:1,end:3.5,text:'Line one\nline two'}]}},
  ];
  assert.equal(subtitleFile(timeline),'1\n00:00:00,500 --> 00:00:02,000\nHello there\n\n2\n00:00:05,000 --> 00:00:07,500\nLine one line two\n');
});

test('angle brackets in caption text are replaced so the subtitle file stays plain',()=>{
  const timeline=[{start:2,seconds:3,sequence:{cues:[{start:0,end:1,text:'a<b>c'}]}}];
  assert.equal(subtitleFile(timeline),'1\n00:00:02,000 --> 00:00:03,000\na b c\n');
});
