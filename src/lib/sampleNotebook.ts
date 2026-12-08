import { NotebookDocument } from '../types/notebook';
import { generateCellId } from './nbformat';

export function createSampleNotebook(): NotebookDocument {
  const now = Date.now();

  return {
    id: `nb_sample_${now}`,
    name: '체육_수업_만족도_예제.ipynb',
    createdAt: now,
    updatedAt: now,
    driveFolder: 'Colab Notebooks/연구노트',
    isSample: true,
    cells: [
      {
        id: 'md_intro',
        cell_type: 'markdown',
        source: `# 체육 수업 만족도 분석 예제

이 노트북은 **ColabNote**에서 로컬로 실행한 뒤 표준 \`.ipynb\` 파일로 저장하여, 지도교수님이 Google Colab에서 그대로 재실행할 수 있도록 구성한 시연용 연구 노트입니다.

- **분석 대상**: 가상 체육 수업 수강생 30명 (1~3학년 각 10명, 외부 파일 없이 코드 내 생성)
- **측정 항목**: 수업 만족도(5점 척도), 활동 참여도(5점 척도), 재수강 희망 여부
- **실행 환경**: Python 3 · \`numpy\`, \`pandas\`, \`matplotlib\` (Colab 기본 설치 패키지, 별도 \`!pip\` 불필요)`,
        execution_count: null,
        outputs: [],
      },
      {
        id: 'code_data',
        cell_type: 'code',
        source: `import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

# 재현 가능하도록 난수 시드 고정 (가상 데이터 30명 생성)
rng = np.random.default_rng(42)

grades = np.repeat(['1학년', '2학년', '3학년'], 10)
satisfaction = np.concatenate([
    np.clip(rng.normal(4.35, 0.42, 10), 1.0, 5.0),
    np.clip(rng.normal(3.92, 0.55, 10), 1.0, 5.0),
    np.clip(rng.normal(4.58, 0.35, 10), 1.0, 5.0),
]).round(2)

engagement = np.clip(satisfaction - rng.normal(0.15, 0.3, 30), 1.0, 5.0).round(2)
retake = np.where(satisfaction >= 4.0, '희망', '보통')

df = pd.DataFrame({
    '학생ID': [f'S{i:02d}' for i in range(1, 31)],
    '학년': grades,
    '수업만족도': satisfaction,
    '활동참여도': engagement,
    '재수강희망': retake,
})

print(f'총 응답자 수: {len(df)}명 (결측치: {df.isna().sum().sum()}건)')
df.head(8)`,
        execution_count: null,
        outputs: [],
      },
      {
        id: 'code_stats',
        cell_type: 'code',
        source: `# 학년별 기술통계 요약 표 (인원, 평균, 표준편차, 최소, 최대)
summary = (
    df.groupby('학년')[['수업만족도', '활동참여도']]
    .agg(['count', 'mean', 'std', 'min', 'max'])
    .round(2)
)

overall_mean = df['수업만족도'].mean()
retake_ratio = (df['재수강희망'] == '희망').mean() * 100
print(f'전체 수업만족도 평균: {overall_mean:.2f} / 5.00점')
print(f'재수강 희망 비율: {retake_ratio:.1f}%')

summary`,
        execution_count: null,
        outputs: [],
      },
      {
        id: 'md_viz_note',
        cell_type: 'markdown',
        source: `## 학년별 평균 비교 시각화

아래 셀은 위에서 계산한 \`df\` 변수를 그대로 공유받아 학년별 **수업 만족도 평균**을 막대그래프로 시각화합니다.  
Colab에서 \`모두 실행\`을 눌러도 외부 파일 경로 오류 없이 동일한 표와 그래프가 재현됩니다.`,
        execution_count: null,
        outputs: [],
      },
      {
        id: 'code_chart',
        cell_type: 'code',
        source: `# 학년별 수업 만족도 평균 막대그래프
grade_means = df.groupby('학년')['수업만족도'].mean()

fig, ax = plt.subplots(figsize=(7.2, 4.2), dpi=130)
colors = ['#F9AB00', '#E8710A', '#D95F02']
bars = ax.bar(grade_means.index, grade_means.values, color=colors, width=0.52, edgecolor='#FFFFFF', linewidth=1.2)

ax.set_ylim(0, 5.4)
ax.set_ylabel('평균 만족도 (5점 만점)', fontsize=11)
ax.set_title('학년별 체육 수업 만족도 평균 (N = 30)', fontsize=13, fontweight='bold', pad=14)
ax.grid(axis='y', linestyle='--', alpha=0.45, color='#9CA3AF')
ax.set_axisbelow(True)
ax.spines['top'].set_visible(False)
ax.spines['right'].set_visible(False)

for bar in bars:
    height = bar.get_height()
    ax.text(
        bar.get_x() + bar.get_width() / 2,
        height + 0.12,
        f'{height:.2f}점',
        ha='center',
        va='bottom',
        fontsize=10.5,
        fontweight='bold',
        color='#1F2328',
    )

plt.tight_layout()
plt.show()`,
        execution_count: null,
        outputs: [],
      },
    ],
  };
}

export function createBlankNotebook(): NotebookDocument {
  const now = Date.now();
  const dateTag = new Date(now).toISOString().slice(0, 10).replace(/-/g, '');

  return {
    id: `nb_${now}_${generateCellId()}`,
    name: `연구노트_${dateTag}.ipynb`,
    createdAt: now,
    updatedAt: now,
    driveFolder: 'Colab Notebooks',
    cells: [
      {
        id: generateCellId(),
        cell_type: 'markdown',
        source: `# 새 연구 노트\n\n연구 목적, 사용 데이터, 패키지 버전을 여기에 간단히 기록하세요.`,
        execution_count: null,
        outputs: [],
      },
      {
        id: generateCellId(),
        cell_type: 'code',
        source: `import numpy as np\nimport pandas as pd\n\nprint("Python 실행 환경이 준비되었습니다.")`,
        execution_count: null,
        outputs: [],
      },
    ],
  };
}
