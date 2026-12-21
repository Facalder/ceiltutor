import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { DbTransaction } from '@/server/db'
import { consentProtocols, problems, tamInstruments, tamQuestions } from '@/server/db/schema'

const DEFAULT_PROBLEMS = [
  {
    code: 'PROB-GO-01',
    version: 'v1.0.0',
    title: 'Batas Iterasi Linear Search (Go)',
    language: 'go' as const,
    meetingNumber: 1,
    topic: 'Perulangan & Indeks Slice',
    bugCategory: 'Off-by-One',
    description:
      'Fungsi FindIndex mengembalikan -1 saat elemen target berada di indeks terakhir slice.',
    starterCode:
      'package main\nfunc FindIndex(nums []int, target int) int {\n  for i := 0; i < len(nums)-1; i++ {\n    if nums[i] == target { return i }\n  }\n  return -1\n}',
    testCases: [{ input: '[4, 7, 9], 9', expectedOutput: '2', actualOutput: '-1' }],
    referenceFaultLocation: 'Kondisi loop i < len(nums)-1 melewati elemen terakhir.',
    referenceSolution: 'Ubah kondisi loop menjadi i < len(nums).'
  },
  {
    code: 'PROB-JAVA-01',
    version: 'v1.0.0',
    title: 'Inisialisasi Nilai Maksimum Array (Java)',
    language: 'java' as const,
    meetingNumber: 1,
    topic: 'Array & Perbandingan Nilai',
    bugCategory: 'Wrong Initialization',
    description: 'Method findMax mengembalikan 0 ketika seluruh elemen array bernilai negatif.',
    starterCode:
      'public class MaxFinder {\n  public static int findMax(int[] nums) {\n    int max = 0;\n    for (int n : nums) { if (n > max) max = n; }\n    return max;\n  }\n}',
    testCases: [{ input: '[-10, -3, -7]', expectedOutput: '-3', actualOutput: '0' }],
    referenceFaultLocation: 'Variabel max diinisialisasi dengan 0 bukan nums[0].',
    referenceSolution: 'Inisialisasi int max = nums[0] setelah validasi panjang array.'
  },
  {
    code: 'PROB-GO-02',
    version: 'v1.0.0',
    title: 'Kondisi Tengah Binary Search (Go)',
    language: 'go' as const,
    meetingNumber: 2,
    topic: 'Pencarian Biner',
    bugCategory: 'Boundary Condition',
    description:
      'Fungsi BinarySearch gagal menemukan elemen ketika batas kiri bertemu dengan batas kanan.',
    starterCode:
      'package main\nfunc BinarySearch(nums []int, target int) int {\n  low, high := 0, len(nums)-1\n  for low < high {\n    mid := low + (high-low)/2\n    if nums[mid] == target { return mid }\n    if nums[mid] < target { low = mid + 1 } else { high = mid - 1 }\n  }\n  return -1\n}',
    testCases: [{ input: '[2, 5, 8, 12], 12', expectedOutput: '3', actualOutput: '-1' }],
    referenceFaultLocation: 'Kondisi loop low < high berhenti sebelum memeriksa low == high.',
    referenceSolution: 'Ubah kondisi perulangan menjadi for low <= high.'
  },
  {
    code: 'PROB-JAVA-02',
    version: 'v1.0.0',
    title: 'Deteksi Palindrom Dua Pointer (Java)',
    language: 'java' as const,
    meetingNumber: 2,
    topic: 'String & Two Pointers',
    bugCategory: 'Pointer Update',
    description:
      'Method isPalindrome mengembalikan true secara keliru pada string yang karakter ujungnya cocok.',
    starterCode:
      'public class PalindromeCheck {\n  public static boolean isPalindrome(String s) {\n    int left = 0, right = s.length() - 1;\n    while (left < right) {\n      if (s.charAt(left) != s.charAt(right)) return false;\n      left++;\n      right++;\n    }\n    return true;\n  }\n}',
    testCases: [
      { input: '"abba"', expectedOutput: 'true', actualOutput: 'IndexOutOfBoundsException' }
    ],
    referenceFaultLocation: 'Pointer right bertambah (right++) alih-alih berkurang.',
    referenceSolution: 'Ganti right++ menjadi right-- di dalam loop while.'
  },
  {
    code: 'PROB-GO-03',
    version: 'v1.0.0',
    title: 'Penghitungan Frekuensi Map (Go)',
    language: 'go' as const,
    meetingNumber: 3,
    topic: 'Map & Agregasi Data',
    bugCategory: 'State Overwrite',
    description:
      'Fungsi CountFreq selalu mengembalikan 1 untuk setiap elemen unik yang muncul berulang.',
    starterCode:
      'package main\nfunc CountFreq(items []string) map[string]int {\n  freq := make(map[string]int)\n  for _, item := range items {\n    freq[item] = 1\n  }\n  return freq\n}',
    testCases: [
      {
        input: '["go", "java", "go"]',
        expectedOutput: '{go:2, java:1}',
        actualOutput: '{go:1, java:1}'
      }
    ],
    referenceFaultLocation: 'Nilai map ditimpa dengan 1 (freq[item] = 1) bukan diinkremen.',
    referenceSolution: 'Gunakan freq[item]++ untuk mengakumulasi kemunculan.'
  },
  {
    code: 'PROB-JAVA-03',
    version: 'v1.0.0',
    title: 'Rata-Rata Nilai Integer (Java)',
    language: 'java' as const,
    meetingNumber: 3,
    topic: 'Aritmatika & Tipe Data',
    bugCategory: 'Integer Division',
    description:
      'Method average kehilangan bagian desimal ketika total tidak habis dibagi panjang array.',
    starterCode:
      'public class StatsCalc {\n  public static double average(int[] scores) {\n    int sum = 0;\n    for (int s : scores) sum += s;\n    return sum / scores.length;\n  }\n}',
    testCases: [{ input: '[80, 85]', expectedOutput: '82.5', actualOutput: '82.0' }],
    referenceFaultLocation:
      'Pembagian integer sum / scores.length memotong pecahan sebelum return.',
    referenceSolution: 'Lakukan cast (double) sum / scores.length.'
  }
]

export async function seedDefaultProblems(
  tx: DbTransaction,
  actorId: string | null
): Promise<Map<string, string>> {
  await tx
    .insert(problems)
    .values(
      DEFAULT_PROBLEMS.map((item) => ({
        ...item,
        isActive: true,
        createdBy: actorId,
        updatedBy: actorId
      }))
    )
    .onConflictDoNothing()

  const problemRows = await tx
    .select({ id: problems.id, code: problems.code })
    .from(problems)
    .where(
      and(
        inArray(
          problems.code,
          DEFAULT_PROBLEMS.map((item) => item.code)
        ),
        isNull(problems.deletedAt)
      )
    )

  return new Map(problemRows.map((row) => [row.code, row.id]))
}

export async function seedConsentAndTamInstruments(
  tx: DbTransaction,
  actorId: string | null
): Promise<{
  consentProtocolId: string
  consentProtocolVersion: string
  tamInstrumentId: string
  tamQuestionIds: Array<{ id: string; itemCode: string }>
}> {
  await tx
    .insert(consentProtocols)
    .values({
      version: 'v1.0.0',
      title: 'Lembar Persetujuan Partisipasi Penelitian CeilTutor',
      contentMarkdown:
        'Partisipasi dalam sesi praktikum debugging berbantuan tutor AI ini bersifat sukarela. Seluruh log interaksi dianonimkan sebelum dianalisis untuk keperluan riset akademik.',
      isActive: true,
      createdBy: actorId,
      updatedBy: actorId
    })
    .onConflictDoNothing()

  const consentRows = await tx
    .select({ id: consentProtocols.id, version: consentProtocols.version })
    .from(consentProtocols)
    .where(and(eq(consentProtocols.version, 'v1.0.0'), isNull(consentProtocols.deletedAt)))
    .limit(1)
  const consentProtocolId = consentRows[0]!.id

  await tx
    .insert(tamInstruments)
    .values({
      version: 'v1.0.0',
      title: 'Kuesioner Penerimaan Teknologi CeilTutor (TAM)',
      description: 'Penilaian persepsi kegunaan dan kemudahan penggunaan tutor debugging.',
      scaleMin: 1,
      scaleMax: 5,
      scaleLabels: {
        '1': 'Sangat Tidak Setuju',
        '2': 'Tidak Setuju',
        '3': 'Netral',
        '4': 'Setuju',
        '5': 'Sangat Setuju'
      },
      isActive: true,
      createdBy: actorId,
      updatedBy: actorId
    })
    .onConflictDoNothing()

  const tamRows = await tx
    .select({ id: tamInstruments.id })
    .from(tamInstruments)
    .where(and(eq(tamInstruments.version, 'v1.0.0'), isNull(tamInstruments.deletedAt)))
    .limit(1)
  const tamInstrumentId = tamRows[0]!.id

  await tx
    .insert(tamQuestions)
    .values([
      {
        instrumentId: tamInstrumentId,
        construct: 'PU',
        itemCode: 'PU-01',
        promptText: 'Tutor membantu saya menemukan akar kesalahan program lebih terstruktur.',
        displayOrder: 1,
        isRequired: true
      },
      {
        instrumentId: tamInstrumentId,
        construct: 'PU',
        itemCode: 'PU-02',
        promptText: 'Petunjuk bertahap dari tutor meningkatkan pemahaman saya terhadap bug.',
        displayOrder: 2,
        isRequired: true
      },
      {
        instrumentId: tamInstrumentId,
        construct: 'PEOU',
        itemCode: 'PEOU-01',
        promptText: 'Antarmuka dan alur diskusi dengan tutor mudah dipahami.',
        displayOrder: 3,
        isRequired: true
      },
      {
        instrumentId: tamInstrumentId,
        construct: 'PEOU',
        itemCode: 'PEOU-02',
        promptText: 'Saya dapat berinteraksi dengan tutor tanpa hambatan teknis berarti.',
        displayOrder: 4,
        isRequired: true
      }
    ])
    .onConflictDoNothing()

  const tamQuestionIds = await tx
    .select({ id: tamQuestions.id, itemCode: tamQuestions.itemCode })
    .from(tamQuestions)
    .where(and(eq(tamQuestions.instrumentId, tamInstrumentId), isNull(tamQuestions.deletedAt)))

  return {
    consentProtocolId,
    consentProtocolVersion: consentRows[0]!.version,
    tamInstrumentId,
    tamQuestionIds
  }
}
