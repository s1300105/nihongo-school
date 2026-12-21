"""Edit decisions for N4. Times are seconds. Slashes indicate subtitle line breaks."""
from typing import NamedTuple


class Film(NamedTuple):
    guest: str
    name: str
    hook: str
    cue: str
    # Opening, speaking prompt, reply, reaction, repeat, end card, total length.
    times: tuple
    # Source in points on the recorded dialogue. Cuts fall between sentences.
    cuts: tuple
    # Relative seconds, Japanese and English for each speech segment.
    opening: tuple
    answer: tuple
    reaction: tuple
    actions: tuple


films = [
    Film("ittan", "Ittan", "One last/delivery.", "Offer to help/in Japanese.",
         (1.55, 3.90, 6.40, 8.75, 12.20, 14.90, 17), (0, 0, 0),
         ((0, "この荷物は重いです…。", "This bag is heavy…"),),
         ("手伝いましょうか。", "Shall I help?", "Tetsudaimashō ka?", "ましょうか"),
         ((0, "ありがとう！", "Thanks!"), (1.38, "一緒に運びましょう。", "Let’s carry it together.")),
         ((0, "sad"), (4.0, "think"), (6.5, "idle"), (9.5, "joy"), (14.9, "wave"))),

    Film("karakasa", "Kasa", "Kasa heard/a wild rumor.", "Say “You’re kidding.”",
         (1.85, 6.10, 8.60, 10.85, 13.60, 16.50, 19), (1.68, 0, 2.30),
         ((0, "最近、松の木のところに/大きい鳥がいるそうですよ。", "They say there’s a big bird/by the pine trees."),),
         ("嘘でしょう。", "You’re kidding.", "Uso deshō.", "でしょう"),
         ((0, "人より大きいそうですよ。", "Bigger than a person,/apparently."),),
         ((0, "wave"), (2, "think"), (4.5, "idle"), (10.9, "joy"), (16.5, "wave"))),

    Film("zashiki", "Warashi", "Warashi kept/a photo.", "Ask before you look.",
         (1.85, 5.05, 7.55, 9.75, 11.60, 14.00, 16), (0, 0, 0),
         ((0, "それから、引き出しに/写真が入れてあるよ。", "And there’s a photo/in the drawer."),),
         ("見てもいいですか。", "May I look?", "Mite mo ii desu ka?", "てもいい"),
         ((0, "うん、いいよ。", "Sure."),),
         ((0, "wave"), (2, "idle"), (5.05, "think"), (7.55, "idle"), (9.80, "joy"), (14, "wave"))),

    Film("amabie", "Amabie", "A storm’s coming./There’s still work to do.", "Reassure Amabie.",
         (2.35, 5.15, 7.65, 10.75, 15.15, 17.85, 20), (0, 0, 0),
         ((0, "でも、時間が/足りないかもしれない。", "But we might not have/enough time."),),
         ("みんなで急げば、/間に合いますよ。", "If we all hurry, we’ll make it.", "Minna de isogeba,/ma ni aimasu yo.", "間に合いますよ"),
         ((0, "そうだね。", "Right!"), (1.33, "みんなで力を出せば、/大丈夫だね！", "If we work together,/we’ll be fine!")),
         ((0, "sad"), (4, "think"), (6.5, "idle"), (10.9, "joy"), (12.9, "idle"), (17.9, "wave"))),

    Film("ningyo", "Ningyo", "Ningyo’s a mermaid/learning to walk.", "Invite Ningyo along.",
         (2.15, 4.75, 7.25, 10.50, 10.50, 12.95, 15), (1.62, 0),
         ((0, "できるだけ/歩いてみたいです。", "I’d like to try walking/as much as I can."),),
         ("じゃ、一緒に島を/歩きましょう。", "Then let’s walk around/the island together.", "Ja, issho ni shima o/arukimashō.", "ましょう"),
         (), ((0, "wave"), (2, "idle"), (5, "think"), (7.5, "idle"), (9.9, "joy"), (13, "wave"))),

    Film("oni", "Oni", "Oni needs you/and Kappa.", "Say yes to Oni.",
         (1.85, 9.00, 11.50, 13.75, 13.75, 15.95, 18), (0, 0),
         ((0, "僕は太鼓を打つんだ。", "I’m playing the drum."),
          (2.08, "でも、少し心配……。", "But I’m a little nervous…"),
          (4.55, "二人に練習を/手伝ってほしい。", "I’d like you two to/help me practice.")),
         ("はい、手伝います。", "Yes, we’ll help.", "Hai, tetsudaimasu.", "手伝います"),
         (), ((0, "wave"), (2, "idle"), (3.85, "sad"), (7.85, "idle"), (13.0, "joy"), (15.95, "wave"))),

    Film("nekomata", "Nekomata", "You booked a room/for tonight.", "Ask why.",
         (2.00, 4.40, 6.90, 8.90, 13.20, 15.75, 18), (0, 0, 0),
         ((0, "あの……部屋が一つ/足りないんです。", "Um… we’re one room short."),),
         ("どうしてですか。", "Why?", "Dōshite desu ka?", "どうして"),
         ((0, "予約を間違えて/すみません。", "I’m sorry I got the/reservations wrong."),
          (2.42, "私の失敗です。", "It’s my mistake.")),
         ((0, "sad"), (4, "think"), (6.5, "idle"), (9.0, "sad"), (13.0, "idle"))),

    Film("baku", "Baku", "Baku eats/dreams.", "Suggest some tea.",
         (1.70, 4.60, 7.10, 9.70, 14.00, 16.75, 19), (3.42, 0, 0),
         ((0, "夢を食べすぎて、/眠れないんです。", "I ate too many dreams,/and I can’t sleep."),),
         ("お茶を飲んだら/どうですか。", "Why don’t you have/some tea?", "Ocha o nondara/dō desu ka?", "たら"),
         ((0, "ありがとうございます。", "Thank you."), (2.02, "……でも、/まだ眠れません。", "… But I still can’t sleep.")),
         ((0, "sad"), (4, "think"), (6.5, "idle"), (9.80, "wave"), (11.8, "sad"), (15.8, "idle"))),
]
