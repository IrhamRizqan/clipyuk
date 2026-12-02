import type { CampaignPreset } from "./schemas";

export interface BuildAgentPromptParams {
  projectId: string;
  stage: "candidates" | "curate" | "live-clip";
  campaign: CampaignPreset;
  topicHint?: string;
  clipId?: string;
}

export function buildAgentCurationPrompt(params: BuildAgentPromptParams): string {
  const { projectId, stage, campaign, topicHint, clipId } = params;
  const hashtagsLine = campaign.hashtags.join(" ");
  const rulesBlock = campaign.rules.map((r, idx) => `${idx + 1}. ${r}`).join("\n");
  const hintBlock = topicHint?.trim()
    ? `\nFokus / catatan user: "${topicHint.trim()}"\n`
    : "";

  if (stage === "candidates") {
    return [
      `Tolong kurasi kandidat klip viral untuk project ClipYuk \`${projectId}\`.`,
      `1. Baca \`playbook/viral-playbook.md\`, \`playbook/reference-notes.md\`, dan \`data/campaigns/${campaign.id}/campaign.json\`.`,
      `2. Baca \`data/projects/${projectId}/source.json\`, \`data/projects/${projectId}/heatmap.json\`, dan \`data/projects/${projectId}/scan-transcript.json\`.`,
      hintBlock,
      `3. Pilih 5-12 rentang momen paling berpotensi FYP (durasi 15-40 detik, memeable/reaksi kaget/lucu) dan tulis ke \`data/projects/${projectId}/candidates.json\` dengan format \`{ "candidates": [{ "id": "cand-1", "startSec": ..., "endSec": ..., "reason": "..." }] }\`.`,
      `4. Setelah itu jalankan worker fetch-segments atau beri tahu aku untuk klik Fetch Segments di Studio.`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  const targetSegmentNote = clipId
    ? `Fokus pada segmen live baru \`data/projects/${projectId}/segments/${clipId}/\` (\`words.json\` + \`contact-sheet.jpg\`) dan tambahkan/perbarui ke \`data/projects/${projectId}/clips.json\`.`
    : `Periksa setiap folder di \`data/projects/${projectId}/segments/*/\` (\`words.json\` + lihat visual \`contact-sheet.jpg\`) dan tulis rencana edit lengkap ke \`data/projects/${projectId}/clips.json\`.`;

  return [
    `Tolong susun rencana edit viral siap-render untuk project ClipYuk \`${projectId}\`.`,
    `Wajib ikuti \`playbook/viral-playbook.md\` dan aturan campaign **${campaign.name}**:`,
    rulesBlock,
    `Urutan hashtag wajib (jangan diubah): ${hashtagsLine}`,
    hintBlock,
    targetSegmentNote,
    `Pastikan setiap klip memiliki: layout yang tepat (default \`${campaign.defaultLayout}\`), hook 0-3s yang kuat, potong jeda hening (\`removeRanges\`), minimal 2 retention event (\`facecam-punch-in\` / zoom / meme \`overlays\` dengan \`placeholderPrompt\` jelas + SFX dari \`assets/sfx/\`), skor viralitas, cek compliance, serta caption + commentBait + hashtags wajib.`,
    `Aturan koordinat waktu wajib: \`captions.words\` memakai detik sumber dari \`words.json\` (diremap otomatis terhadap \`trimStartSec\` & \`removeRanges\`), sedangkan \`hook\`, \`keyframes\`, \`overlays\`, dan \`sfx\` memakai detik timeline output (0 sampai durasi akhir klip).`,
  ]
    .filter(Boolean)
    .join("\n");
}
