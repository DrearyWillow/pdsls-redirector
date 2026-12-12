import { test } from 'bun:test'
import assert from 'node:assert/strict'
import { planAction } from '../src/plan.ts'
import { alice, bob, fixture } from './network.js'
// Real-world URLs and AT URIs, many carried over from the 1.x Firefox version.
import cases from './examples.json' with { type: 'json' }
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
      records: [
        {
          uri: stream,
          value: {
            content: { uri: 'at://did:web:hugeblank.dev/live.grayhaze.format.hls/3ldwoo3lnr22m' },
          },
        },
      ],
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
    ['at://did:plc:7qitycu5fq3ijt6vkprpfhfo/buzz.bookhive.book/3ljzug6alc22q']: {
      hiveId: 'bk_vJqvnlVDObZ8WI8IDikG',
    },
    ['at://did:plc:hx53snho72xoj7zqt5uice4u/buzz.bookhive.buzz/3lkggokbnts2h']: { book: { uri: book } },
    [book]: { hiveId: 'bk_3bUlK3bFMgFFuJXP4wd3' },
    ['at://did:plc:2xau7wbgdq4phuou2ypwuen7/fyi.unravel.frontpage.comment/3ljivixecy42a']: {
      post: { uri: 'at://did:plc:tas6hj2xjrqben5653v5kohk/fyi.unravel.frontpage.post/3ljiv4fprds2s' },
    },
    ['at://did:web:hugeblank.dev/live.grayhaze.interaction.chat/3ldwrna46ps2m']: {
      stream: { uri: stream },
    },
    ['at://did:plc:vqqvvqtd2jazpzref6brt3wn/app.popsky.listItem/3lkd2gxnfrs2m']: {
      listUri: 'at://did:plc:vqqvvqtd2jazpzref6brt3wn/app.popsky.list/3ljrg7jyh4s2q',
    },
    ['at://did:plc:vqqvvqtd2jazpzref6brt3wn/app.popsky.like/3lkeyssgokk2m']: {
      subjectUri: 'at://did:plc:3danwc67lo7obz2fmdg6jxcr/app.popsky.review/3lkey5zlkts2m',
    },
    ['at://did:plc:vqqvvqtd2jazpzref6brt3wn/app.popsky.comment/3ljkslxhse22u']: {
      subjectUri: 'at://did:plc:ofrbh253gwicbkc5nktqepol/app.popsky.review/3ljk2wnjpo22u',
    },
    ['at://did:plc:iwtmkowtwqwjumuk22qhvoqc/exchange.recipe.comment/01JH909AWQKC857RVE89H63VXR']: {
      recipe: { uri: 'at://' + alice + '/exchange.recipe.recipe/01JH78172FHQSKC36608B39JYV' },
    },
    ['at://did:plc:hx53snho72xoj7zqt5uice4u/my.skylights.rel/3lka75lkygc2k']: { from: 'skywatched' },
    ['at://did:plc:hx53snho72xoj7zqt5uice4u/my.skylights.rel/3lc7cyds5al2w']: {},
    ['at://did:plc:hwevmowznbiukdf6uk5dwrrq/sh.tangled.repo/3ljtxdvg6bt22']: { name: 'hmmm' },
    ['at://did:plc:hwevmowznbiukdf6uk5dwrrq/sh.tangled.repo.issue/3ljryyovxgi22']: {
      issueId: 1,
      repo: repo('another'),
    },
    [repo('another')]: { name: 'another' },
    ['at://did:plc:hwevmowznbiukdf6uk5dwrrq/sh.tangled.repo.issue.comment/3lk7c6e3drl22']: { issue },
    [issue]: { issueId: 38, repo: repo('core', other) },
    [repo('core', other)]: { name: 'core' },
    ['at://did:plc:hwevmowznbiukdf6uk5dwrrq/sh.tangled.repo.issue.state/3lkb2wcdw3g22']: {},
    ['at://did:plc:hwevmowznbiukdf6uk5dwrrq/sh.tangled.repo.pull/3lkdophajuy22']: {
      pullId: 1,
      targetRepo: repo('test'),
    },
    [repo('test')]: { name: 'test' },
    ['at://did:plc:hwevmowznbiukdf6uk5dwrrq/sh.tangled.repo.pull.comment/3lkdmp3yawm22']: { pull },
    [pull]: { pullId: 7, targetRepo: repo('test') },
    ['at://did:plc:hx53snho72xoj7zqt5uice4u/sh.tangled.feed.star/3lk6syz7fnb22']: {
      subject: repo('aglais', bob),
    },
    [repo('aglais', bob)]: { name: 'aglais' },
  },
}
for (const t of cases) {
  const input = t.url ?? 'https://pdsls.dev/' + t.uri
  test(input + (t.settings ? ' ' + JSON.stringify(t.settings) : ''), async () => {
    const actual = await planAction({ input, options: t.settings }, fixture(data).request)
    assert.deepEqual(actual, { kind: 'navigate', url: t.output })
  })
}
