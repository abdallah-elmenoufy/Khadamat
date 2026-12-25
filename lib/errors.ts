/** Codes raised by the database functions, in words a neighbour can act on. */
const MESSAGES: Record<string, string> = {
  identity_missing: "النت مهنّج شوية. جرّب تاني.",
  not_member: "الصفحة دي للجيران بس.",
  not_admin: "ده للأدمن بس.",
  already_set_up: "المجموعة اتعملت قبل كده. اطلب لينك الدعوة من الأدمن.",
  bad_invite: "لينك الدعوة ده اتغيّر. اطلب اللينك الجديد من الأدمن.",
  owner_stays: "صاحب المجموعة بيفضل أدمن. لازم يسلّمها لأدمن تاني الأول.",
  owner_only: "صاحب المجموعة بس يقدر يعمل ده.",
  bad_phone: "الرقم مش مظبوط. اكتبه زي 01001234567.",
  not_agreed: "اسأله الأول لو موافق إن رقمه يتحط هنا.",
  job_missing: "اختار شغلته، من واحدة لأربعة.",
  again_missing: "قولنا هتكلّمه تاني ولا لأ.",
  blocked_number: "صاحب الرقم ده طلب إنه مايتحطش في الدليل.",
  phone_taken: "الرقم ده متسجّل لحد تاني في الدليل.",
  not_listed: "الاسم ده مش موجود في الدليل دلوقتي.",
  own_recommendation: "الترشيح ده بتاعك، ولازم أدمن تاني يوافق عليه.",
  too_many_questions: "سألت كتير النهارده. جرّب تاني بكرة.",
};

export function explain(error: { message: string } | null): string {
  return (error && MESSAGES[error.message]) || "حصلت مشكلة ومتسجّلش حاجة. جرّب تاني.";
}
