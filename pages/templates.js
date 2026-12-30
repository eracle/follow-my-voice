// The script templates published under /teleprompter-scripts/, one page each.
// Add an entry, run `npm run build:pages`, and the page, the list, the related
// links and the sitemap follow. Set `updated` when an entry changes: it is the
// date search engines see.
//
// Only add a template when its script and advice are its own: search engines
// treat pages that differ by a swapped keyword as spam.
export const TEMPLATES = [
  {
    slug: 'youtube-video-intro',
    group: 'Video',
    name: 'YouTube video intro',
    updated: '2026-12-30',
    description: 'A YouTube intro script you can read from a teleprompter: the problem first, then the promise, the plan and a short reason to stay.',
    intro: 'Most viewers decide in the first few seconds. This intro opens on their problem and leaves your name for later.',
    script: `You've tried to [thing the viewer wants to do], and it keeps going wrong at the same point. You [common mistake], and an hour later you're back where you started.

I did that for [how long]. Then I changed one thing, and it started working.

In this video I'll show you what I changed, step by step, so you can do it today with what you already have.

First, we'll look at why the usual advice fails. Then I'll walk you through [the method]. And at the end, I'll show you the mistake that cost me the most time, so you can skip it.

I'm [name], and on this channel I [what you do, in a few words].

Let's start with the part everyone gets wrong.`,
    tips: [
      'Put the reading line near the top of the screen and the camera right above it, so your eyes stay close to the lens.',
      'Say the first sentence from memory. It is the one people judge you on.',
      'Cut the greeting. "Hey guys, welcome back" spends seconds you need for the problem.',
    ],
  },
  {
    slug: 'short-vertical-video',
    group: 'Video',
    name: 'TikTok, Reels or Shorts video',
    updated: '2026-12-30',
    description: 'A script under a minute for TikTok, Instagram Reels and YouTube Shorts: one claim, three quick steps and an ending that loops.',
    intro: 'A vertical video has room for one idea. This script makes a claim, proves it in three steps and stops.',
    script: `Stop [common habit]. Do this instead.

Step one. [First action, in one short sentence.] It takes ten seconds.

Step two. [Second action.] This is the part most people skip, and it's the reason it doesn't work for them.

Step three. [Third action.] Now look at the difference.

That's it. Same [tool or ingredient], same amount of time, much better result.

Save this for the next time you [situation], because you will forget step two.`,
    tips: [
      'Use large text and wide side margins. On a phone held upright, short lines keep your eyes from moving sideways.',
      'Film with a second device: a phone usually lets only one app use the microphone at a time.',
      'Leave a beat of silence between steps. The prompter waits, and the pauses make clean cuts.',
    ],
  },
  {
    slug: 'product-demo-video',
    group: 'Video',
    name: 'product demo video',
    updated: '2026-12-30',
    description: 'A product demo script that follows one customer task from start to finish, with places to pause while you show the screen.',
    intro: 'A demo is easier to follow when it completes one real task. This script does that, and leaves the feature list for your website.',
    script: `This is [product]. In the next two minutes I'll use it to [one task a customer needs done], from start to finish.

Here's the situation. You have [starting point], and you need [result] by the end of the day. Normally that means [the slow way].

I'll start here, on [first screen]. I click [button], and I choose [option].

Notice what I didn't have to do. I didn't [tedious step], because [product] already did it.

Next, I want to change [detail]. I select it, type the new value, and everything that depends on it updates.

Now the last step. I press [button], and here is the finished [result]. I can send it, download it, or come back and edit it tomorrow.

That's the whole job, done.

If you'd like to try it with your own [data or files], go to [address]. You can start with [free trial or first step], and if you get stuck, write to us. A person will answer.`,
    tips: [
      'Stop talking while you click. The prompter holds your place until you say the next word.',
      'Record the voice first and the screen second if the two are hard to do together.',
      'Name the button as it appears on the screen, so viewers can find it when they try it themselves.',
    ],
  },
  {
    slug: 'online-course-lesson',
    group: 'Video',
    name: 'online course lesson',
    updated: '2026-12-30',
    description: 'A lesson script for online courses: what students will be able to do, one idea, a worked example, a common mistake and an exercise.',
    intro: 'Students replay lessons to find one thing. A fixed order, the same in every lesson, helps them find it.',
    script: `Welcome to lesson [number]. By the end of it, you'll be able to [one specific skill].

You'll need [material or file]. If you don't have it open yet, pause here and get it.

Here's the idea in one sentence. [The idea.]

Let me say that another way. Think of [familiar comparison]. When [something happens there], [the matching thing happens here]. That's all this is.

Let's do one together. We start with [starting point]. The question to ask is, [question]. In this case the answer is [answer], so we [action]. Then we check it. Does [result] make sense? Yes, because [reason].

Now, a mistake almost everyone makes the first time. They [mistake]. It looks right, but [what goes wrong]. If that happens to you, go back to [step] and try again.

Your turn. Below this video there's an exercise. Do it before you watch the next lesson, even if it takes you a few attempts. Doing it is where you learn it.

In the next lesson, we'll use this to [next skill]. See you there.`,
    tips: [
      'Turn on Record the take. The transcript gives you a first draft of the captions or the lesson notes.',
      'Read numbers and formulas slowly. If you pause to point at something, the text waits.',
      'Keep one skill per lesson. If the first line needs the word "and", you may have two lessons.',
    ],
  },
  {
    slug: 'podcast-intro',
    group: 'Video',
    name: 'podcast intro',
    updated: '2026-12-30',
    description: 'A podcast intro script for an interview episode: a hook from the conversation, the guest, what listeners will hear and a quick request.',
    intro: 'Record the intro after the interview, when you know which moment deserves to go first.',
    script: `[Guest] had [surprising situation], and everyone told them to [the obvious advice]. They did the opposite.

This is [podcast name], the show about [subject] for people who [who it's for]. I'm [name].

My guest today is [guest]. They [what they do, in one plain sentence]. I wanted to talk to them because [your honest reason].

We talk about how they [topic one], what happened when [topic two], and the question they wish more people would ask them.

There's a moment about halfway through, when I ask about [subject], that I've been thinking about ever since.

If you enjoy the episode, send it to one person who'd like it. That's how most people find this show.

Here's my conversation with [guest].`,
    tips: [
      'Sit as you sat for the interview and keep the same distance from the microphone, so the intro matches.',
      'Keep the biography to one sentence. The rest belongs in the show notes.',
      'Spell unusual names the way they sound in the script if the prompter hesitates on them.',
    ],
  },
  {
    slug: 'best-man-speech',
    group: 'Weddings and family',
    name: 'best man speech',
    updated: '2026-12-30',
    description: 'A best man speech template with one good story, a warm turn towards the couple and a toast. Fill in the brackets and practise it aloud.',
    intro: 'One story told well beats five in-jokes. This speech tells a single story, then uses it to say something kind.',
    script: `Good evening, everyone. For those I haven't met, I'm [name], and I've known [groom] for [number] years. That's long enough to know which stories I'm not allowed to tell tonight.

So here's one I am allowed to tell.

When we were [age or place], [groom] decided that he would [ambitious or silly plan]. I told him it was a terrible idea. He listened carefully, thanked me, and did it anyway. By the end of the day, [what went wrong].

But here's what I remember most. When it all fell apart, he didn't complain, and he didn't leave. He stayed until [how he put it right], and he made everyone laugh while he did it.

That's who he is. When [groom] decides that something matters, he stays.

Then he met [partner]. I knew it was serious when [small thing you noticed]. He was calmer. He was happier. He even started [new good habit], which none of us had managed to teach him in [number] years.

[Partner], thank you. You've made my friend the best version of himself, and you've put up with the rest of us.

To both of you: I hope you have a long life full of terrible ideas, and that you always stay to put them right together.

Everyone, please raise your glasses. To [groom] and [partner].`,
    tips: [
      'Practise with the prompter until you only glance at it, then take a printed copy to the wedding.',
      'Test the story on someone who will be there. If it needs explaining, choose another.',
      'Leave room for laughter. The text waits for you during rehearsal, so get used to the pause.',
    ],
  },
  {
    slug: 'maid-of-honor-speech',
    group: 'Weddings and family',
    name: 'maid of honor speech',
    updated: '2026-12-30',
    description: 'A maid of honor speech template about friendship: how you met, what she did for you, the moment you knew, and a toast to the couple.',
    intro: 'This speech is built around something she once did for you, which says more than a list of her qualities.',
    script: `Hello, everyone. I'm [name], and I have the honor of standing next to [bride] today, as I have since [when you met].

We met [how you met]. My first impression was that she was [first impression]. I was wrong about nearly all of it, and I've never been so glad to be wrong.

I want to tell you about one evening. It was [when], and I was having a hard time with [something you're happy to share]. I hadn't told anyone. [Bride] turned up at my door with [what she brought], sat down, and said, "[what she said]."

She didn't try to fix it. She just stayed. And I remember thinking that whoever gets to share a life with this person is very lucky.

Then came [partner]. The first time she told me about [partner], she tried to sound casual. She talked for [amount of time] without taking a breath. So I knew.

[Partner], what I love about the two of you is [something specific you've seen]. You look after her the way she looks after everyone else, and not many people notice that she needs it. You noticed.

[Bride], you've been there for every important day of my life. Thank you for letting me be here for yours.

Please join me in a toast. To [bride] and [partner], and to always having someone at the door.`,
    tips: [
      'Ask her before you share anything private, even if it makes her look wonderful.',
      'Mark the line where you expect to cry, and rehearse starting again from it.',
      'If you change the thing she brought to your door, change the last line of the toast to match it.',
    ],
  },
  {
    slug: 'father-of-the-bride-speech',
    group: 'Weddings and family',
    name: 'father of the bride speech',
    updated: '2026-12-30',
    description: 'A father of the bride speech template: a welcome to both families, a memory of her as a child, a word to the couple and a toast.',
    intro: 'You are both host and parent. The speech welcomes the room first, so the personal part can follow without interruption.',
    script: `Good afternoon, and welcome. On behalf of both our families, thank you for being here. Some of you have come a very long way, and it means a great deal to us.

I'd especially like to welcome [partner]'s family. We've enjoyed getting to know you, and from today we have no choice, so I'm glad it's gone so well.

When [bride] was [age], she [childhood memory]. I tried to help. She told me, very firmly, that she could do it by herself. And she could. I stood there with my hands out, just in case.

I've been standing there with my hands out ever since. That's most of what being a father is.

[Bride], I've watched you become [quality], and [quality], and braver than I ever was. I'm proud of what you've done, but I'm proudest of how you treat people.

[Partner], the first time you came to our house, you [what they did]. I noticed. Later I noticed how she laughed when you were in the room, and after that I stopped worrying.

A little advice, from someone who has had plenty of practice at being wrong. Say sorry early. Eat together when you can. And when one of you says, "I can do it by myself," stand close by anyway.

Ladies and gentlemen, please stand, and raise your glasses to the happy couple. To [bride] and [partner].`,
    tips: [
      'Check the names of everyone you thank, and how to say them.',
      'Choose a memory with something to see in it: a bicycle, a school play, a badly built shelf.',
      'Rehearse standing up, at the volume you will need for the back table.',
    ],
  },
  {
    slug: 'eulogy',
    group: 'Weddings and family',
    name: 'eulogy',
    updated: '2026-12-30',
    description: 'A short, plain eulogy template for a parent, grandparent or friend, with room for one memory and words you can manage to say on the day.',
    intro: 'Short sentences are easier to say when your voice is unsteady. Change anything here that does not sound like you.',
    script: `Thank you all for being here. I'm [name], [person]'s [relationship].

I've been trying to work out how to describe [person] in a few minutes. It can't be done. So I'd like to tell you about one ordinary day.

It was [when]. We were [where]. [Person] was [what they were doing], the way they always did. Nothing special happened. We talked about [subject]. At some point they said, "[something they used to say]."

I didn't know then that it was a day I'd keep. But it's the one I go back to, because it was so completely them.

[Person] cared about [what mattered to them]. If you were ever [helped, fed, taught or teased] by them, you know what I mean. They didn't talk about it much. They just did it, for years.

They weren't perfect. They [small, affectionate fault], and we'll miss that too.

What I learned from [person] is [one thing]. I hope I can do it half as well.

We'll keep telling the stories. We'll keep [a habit or tradition of theirs]. And whenever someone [small everyday thing], I'll think of them, and I'll smile.

Goodbye, [person]. Thank you for everything.`,
    tips: [
      'Take a printed copy, and ask someone to be ready to finish reading it for you.',
      'Pausing is fine. Nobody in the room is in a hurry.',
      'Read it aloud a few times beforehand. The hardest line becomes a little easier each time.',
    ],
  },
  {
    slug: 'graduation-speech',
    group: 'Speeches',
    name: 'graduation speech',
    updated: '2026-12-30',
    description: 'A student graduation speech template that thanks the right people, remembers something the whole class shared and ends on one clear thought.',
    intro: 'Your classmates want to recognise themselves. Build the speech on something everyone in the year lived through.',
    script: `Good morning to our teachers, our families, and the class of [year].

On our first day here, I [small embarrassing thing you did]. I looked around, sure that everyone else knew exactly what they were doing. I've since asked. None of you did.

We learned a lot in this place. Some of it was on the exams. We learned [subject everyone remembers]. We learned that [shared joke about the school]. And we learned what to do when [difficult thing the class went through], which nobody had a lesson plan for.

I remember that time well. People who had hardly spoken before started [how they helped one another]. Nobody asked them to. That's the thing I'd like us to take from here.

To our teachers: thank you for the hours we saw, and for all the ones we didn't.

To our families: you drove us, fed us, and asked how it went, even when we answered with one word. It went well. Thank you.

And to my class. People will ask what you're going to do next. Some of you know. Many of us don't, and that's all right. We didn't know on the first day either.

So go and be new at something again. Look around the room, find the other person who seems lost, and sit next to them.

Congratulations, class of [year]. We did it.`,
    tips: [
      'Ask how long you have, then write for a little less. Applause takes time.',
      'Try the joke about the school on a teacher first.',
      'Outdoors, sound carries slowly and echoes. Practise leaving a full breath between sentences.',
    ],
  },
  {
    slug: 'retirement-speech',
    group: 'Speeches',
    name: 'retirement speech',
    updated: '2026-12-30',
    description: 'A retirement speech template for the person who is leaving: how it began, what changed, who to thank and a good-humoured goodbye.',
    intro: 'This one is for the person retiring. It thanks people for particular things, which they will remember longer than general praise.',
    script: `Thank you, everyone. Please keep eating. I've sat through enough speeches here to know how you feel.

I started in [year]. On my first day, [what the workplace was like then]. I was told the job would take a few months to learn. I'd like to report that I've nearly finished.

A lot has changed since then. We've had [number] offices, [number] computer systems, and at least [number] final versions of the same document. What hasn't changed is that when something went wrong, somebody here always came to help.

I'd like to thank a few of them. [Colleague], for [specific thing they did]. [Colleague], for telling me the truth when I didn't want to hear it. And [colleague], for the coffee, and for never mentioning [funny incident], until today, when I've mentioned it myself.

To my family: thank you for all the evenings when I said I'd be ten minutes. I'm coming home now, and you may regret it.

People ask what I'm going to do. I'm going to [plan]. I'm going to [second plan]. And on Monday morning, at [time], I'm going to wake up, remember, and go back to sleep.

To those of you who are staying: look after one another. The work matters, but you'll forget most of it. You won't forget the people.

It's been a pleasure. Thank you, and goodbye.`,
    tips: [
      'Write down everyone you want to thank, then name three and thank the rest together.',
      'Check that the funny incident is still funny to the person it happened to.',
      'Practise the last two lines until you can say them without looking down.',
    ],
  },
  {
    slug: 'self-introduction-video',
    group: 'Work',
    name: 'self-introduction video for a job application',
    updated: '2026-12-30',
    description: 'A self-introduction video script for job applications, about a minute long: who you are, one result you can prove and why this job.',
    intro: 'The recruiter already has your CV. Use the minute for one piece of evidence and the reason you chose them.',
    script: `Hello, I'm [name]. I'm a [job], and I'm applying for the [position] role at [company].

For the last [number] years I've worked on [kind of work]. The project I'm proudest of is [project]. When I joined it, [the problem]. I [what you did yourself], and as a result, [what changed, with a number if you have one].

What I learned from it is that [one lesson that matters for this job].

I'm applying to [company] because [specific reason, from something they've made or said]. From your job description, it sounds as if you need someone who can [main need]. That's the part of my work I enjoy most.

You'll find the details in my CV. I'd be glad to talk about how I could help with [their goal].

Thank you for your time.`,
    tips: [
      'Look at the lens on the first and last sentences, whatever happens in between.',
      'Record several takes and keep the one that sounds most like a conversation.',
      'Say the company name correctly. Look for a video in which an employee says it.',
    ],
  },
  {
    slug: 'company-update-video',
    group: 'Work',
    name: 'company update video',
    updated: '2026-12-30',
    description: 'A company update script for a manager or CEO: the main news first, what went well, what did not, what happens next and where to ask.',
    intro: 'People listen for what affects them. This update says it at the start and does not hide the bad news in the middle.',
    script: `Hello, everyone. This is the update for [month or quarter]. The main news is [the most important thing, in one sentence].

What does that mean for you? [Who is affected] will [what changes] from [date]. For everyone else, nothing changes for now.

Let me go back over the last [period].

First, what went well. We [achievement], and that was down to [team], who [what they did]. Customers noticed. One of them told us, "[short quote]."

Second, what didn't. We planned to [goal], and we missed it. The reason is [honest reason]. We're fixing it by [action], and [person] is responsible for that.

Now, what's next. Until [date], we have one priority, and it's [priority]. If you have to choose between that and something else, choose that, and tell your manager what you're leaving for later.

I know some of you will have questions about [likely worry]. Here's what I can tell you today. [What you know.] What I don't know yet is [what you don't know], and I'll tell you by [date].

You can ask me anything in [channel], or at [meeting]. I read all of it.

Thank you for your work this [period]. I'll be back with the next update in [month].`,
    tips: [
      'Only use a customer quote you really received, and ask before naming them.',
      'If the news is bad, give it in person first. The video is for the record.',
      'Speech is recognized on your device by default, so an unannounced script stays with you.',
    ],
  },
  {
    slug: 'webinar-opening',
    group: 'Work',
    name: 'webinar opening',
    updated: '2026-12-30',
    description: 'A webinar opening script that covers the welcome, sound check, agenda, questions and recording, then moves quickly to the content.',
    intro: 'The first minutes of a webinar are housekeeping. Reading them keeps them short, and leaves your attention for the audience.',
    script: `Hello, and welcome. I'm [name] from [company], and this is [webinar title].

Before we start, let's check that you can hear me. If the sound is fine, type "yes" in the chat, and tell us where you're joining from.

Thank you. I can see [place], [place], and [place]. Welcome, all of you.

Here's the plan. We'll be here for [number] minutes. First, I'll show you [part one]. Then [speaker] will take you through [part two]. We'll keep the last [number] minutes for your questions.

You don't have to save them for the end. Put them in the [questions box] when you think of them, and [colleague] will collect them.

We're recording this session. You'll get the recording and the slides by email by [day], so there's no need to take screenshots.

One question before we begin, so that I can pitch this at the right level. Have you [used or tried the subject] before? Type one for never, two for a little, and three for often.

Good. I can see a lot of [number]s, so I'll [adjustment].

Let's get into it. We'll start with the question we hear more than any other. [First question.]`,
    tips: [
      'Put the prompter window directly under your webcam and make it narrow.',
      'When you read out names from the chat, the prompter ignores the extra words and waits.',
      'Use headphones, so the microphone hears you and not the other speakers.',
    ],
  },
];
