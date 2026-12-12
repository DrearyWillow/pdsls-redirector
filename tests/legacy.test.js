import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planAction } from '../src/plan.ts'
import { alice, bob, fixture } from './network.js'
import cases from './original.json' with { type: 'json' }
const hailey = 'did:plc:oisofpd7lj26yvgiivf3lxsi'
const owner = 'did:plc:hwevmowznbiukdf6uk5dwrrq'
const other = 'did:plc:wshs7t2adsemcrrd4snkeqli'
const book = 'at://' + alice + '/buzz.bookhive.book/book'
const stream = 'at://did:web:hugeblank.dev/live.grayhaze.content.stream/3ldwoox2cx22m'
const repo = (name, id = owner) => 'at://' + id + '/sh.tangled.repo/' + name
const issue = 'at://' + owner + '/sh.tangled.repo.issue/issue'
const pull = 'at://' + owner + '/sh.tangled.repo.pull/pull'
const data = {
  handles: {
    'bitchy.mom': 'did:web:witchy.mom',
    'mary.my.id': bob,
    'hailey.at': hailey,
    'dreary.dev': alice,
    'dame.is': 'did:plc:gq4fo3u6tqzzdkjlwzpb23tj',
    'woosh.link': 'did:plc:id5dikobjnpksmozcdb6uybm',
    'iame.li': 'did:plc:2zmxikig2sj7gqaezl5gntae',
  },
  origins: { [bob]: 'https://porcini.us-east.host.bsky.network', [hailey]: 'https://pds.haileyok.com' },
  pages: {
    ['at://' + bob + '/sh.tangled.repo']: {
      records: [{ uri: repo('3lk3ewpvur622', bob), value: { name: 'boat' } }],
    },
    ['at://' + alice + '/com.whtwnd.blog.entry']: {
      records: [
        {
          uri: 'at://' + alice + '/com.whtwnd.blog.entry/3lchf56bwlt24',
          value: { title: 'Reply to Dave' },
        },
      ],
    },
    ['at://' + hailey + '/com.whtwnd.blog.entry']: {
      records: [
        {
          uri: 'at://' + hailey + '/com.whtwnd.blog.entry/3kpqdnwwbbs2i',
          value: { title: 'Hello Atproto' },
        },
      ],
    },
    'at://did:web:hugeblank.dev/live.grayhaze.content.stream': {
      records: [{ uri: stream, value: { content: { uri: cases[124].uri } } }],
    },
    'at://did:plc:a5mgfv3la6g7ww2ptxlwafhk/place.stream.livestream': {
      records: [
        {
          uri: 'at://did:plc:a5mgfv3la6g7ww2ptxlwafhk/place.stream.livestream/3llcavuf2422v',
          value: { createdAt: '2025-03-26T16:56:02Z' },
        },
      ],
    },
    'at://did:plc:nhlqb25lxuqovznalcgbj5qd/place.stream.livestream': {
      records: [
        {
          uri: 'at://did:plc:nhlqb25lxuqovznalcgbj5qd/place.stream.livestream/3lm24veduwe24',
          value: { createdAt: '2025-04-05T04:48:00Z' },
        },
      ],
    },
  },
  records: {
    [repo('3lk3eqnvxjv22', bob)]: { name: 'atcute' },
    [cases[115].uri]: { hiveId: 'bk_vJqvnlVDObZ8WI8IDikG' },
    [cases[116].uri]: { book: { uri: book } },
    [book]: { hiveId: 'bk_3bUlK3bFMgFFuJXP4wd3' },
    [cases[119].uri]: {
      post: { uri: 'at://did:plc:tas6hj2xjrqben5653v5kohk/fyi.unravel.frontpage.post/3ljiv4fprds2s' },
    },
    [cases[126].uri]: { stream: { uri: stream } },
    [cases[134].uri]: { listUri: 'at://did:plc:vqqvvqtd2jazpzref6brt3wn/app.popsky.list/3ljrg7jyh4s2q' },
    [cases[136].uri]: {
      subjectUri: 'at://did:plc:3danwc67lo7obz2fmdg6jxcr/app.popsky.review/3lkey5zlkts2m',
    },
    [cases[137].uri]: {
      subjectUri: 'at://did:plc:ofrbh253gwicbkc5nktqepol/app.popsky.review/3ljk2wnjpo22u',
    },
    [cases[140].uri]: {
      recipe: { uri: 'at://' + alice + '/exchange.recipe.recipe/01JH78172FHQSKC36608B39JYV' },
    },
    [cases[145].uri]: { from: 'skywatched' },
    [cases[146].uri]: {},
    [cases[153].uri]: { name: 'hmmm' },
    [cases[154].uri]: { issueId: 1, repo: repo('another') },
    [repo('another')]: { name: 'another' },
    [cases[155].uri]: { issue },
    [issue]: { issueId: 38, repo: repo('core', other) },
    [repo('core', other)]: { name: 'core' },
    [cases[156].uri]: {},
    [cases[157].uri]: { pullId: 1, targetRepo: repo('test') },
    [repo('test')]: { name: 'test' },
    [cases[158].uri]: { pull },
    [pull]: { pullId: 7, targetRepo: repo('test') },
    [cases[159].uri]: { subject: repo('aglais', bob) },
    [repo('aglais', bob)]: { name: 'aglais' },
  },
}
for (const [i, t] of cases.entries()) {
  const input = t.url ?? 'https://pdsls.dev/' + t.uri
  test('legacy ' + i + ' ' + new URL(input).hostname, async () => {
    const actual = await planAction({ input, options: t.settings }, fixture(data).request)
    assert.deepEqual(actual, { kind: 'navigate', url: t.output })
  })
}
