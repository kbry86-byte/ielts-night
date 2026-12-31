# 평일 수업 만드는 절차

먼저 `CLAUDE.md`를 읽는다. 목표: 한국시간 오늘을 포함한 처음 3개 학습일 가운데 없는 날짜만 만든다. 있는 날짜는 덮어쓰지 않는다.

1. **날짜**: `schedule.js`의 isStudyDay, nextStudyDay, partForDate로 날짜와 Part를 정한다. 주말과 공휴일은 뺀다.
2. **두 앱의 목차 비교**: 저장소와 아티팩트의 `bucket/index.json`을 본다. 한쪽에만 있는 날짜는 새로 만들지 않고 있는 쪽의 JSON과 MP3를 그대로 복사한다.
3. **겹침 피하기**: 최근 수업 5개의 주제, 같은 Part 최근 수업 4개의 유형 조합과 정답을 확인한다.
4. **원고**: `tools/standards/DIFFICULTY_STANDARD_v2.md`를 따른다. 예시는 Part 2·3은 `bucket/weekdays-v1/2027-01-04.json`, Part 1·4의 노트는 `exam-*.js`의 EXAM_SHEETS.
   - 1트랙 5문항. ID `dYYYYMMDD-pN`, 문항 `-q1`~`-q5`, 음원 `audio/dYYYYMMDD-pN.mp3`.
   - 단어 수: P1 275–325, P2 325–350, P3 350–400, P4 325–375.
   - 구간마다 요약이 아닌 전체 한국어 번역(`translationMode:"full"`). evidence는 대본과 글자까지 같은 부분. why, pair, trap, qualityReview, difficultyReview(standard, pattern 포함)를 쓴다.
   - P1은 두 사람의 생활 대화, P2는 한 사람의 안내, P3은 학생·교수의 학업 토론(의견이 두 번 이상 바뀜), P4는 원인·비교·과정이 있는 한 사람의 강의.
   - 답은 녹음 순서대로, 정답은 하나로만 정해져야 한다. 정답 단어를 부자연스럽게 되풀이하지 않는다.
   - Cambridge 문제와 대본을 베끼거나 살짝 바꾸지 않는다.
   - `speakers`에 화자별 성별을 적고 이름·호칭·가족관계와 맞춘다. 2인 대화는 남녀를 기본으로 A를 번갈아, 3인은 모두 다른 목소리, 독백은 남녀 교대. voice는 비워 둔다.
5. **원고 검사**: `node tools/validate-lesson.mjs 수업.json`
6. **음원**: `pip install kokoro-onnx numpy` 후
   `python3 tools/generate-voices.py 수업.json --models models --out audio-out --history bucket --download`
   - 설치나 내려받기가 막히면 우회하거나 다른 음성으로 바꾸지 말고 멈춰서 알린다.
   - LUFS -14.5~-13.5, peak -1.0 이하, 길이 80~210초, 분당 145~170단어. 크기를 낮추지 않는다. ffmpeg로 열리는지 확인한다.
   - 여러 날짜를 만들면 먼저 만든 JSON을 bucket에 넣고 다음 것을 만들어 목소리가 겹치지 않게 한다.
7. **마무리 검사**: fingerprint와 publishedAt을 넣고 `node tools/validate-lesson.mjs 수업.json --final`
8. **두 앱에 올리기**: 새 JSON, MP3, 갱신한 `bucket/index.json`만 올린다. 커밋 메시지는 "수업 추가: 날짜들". 저장소의 앱 코드는 건드리지 않는다.
9. **일치 점검**: 아티팩트 list_files 결과로 `python3 tools/check-sync.py`를 돌린다. 새 수업이 없는 날에도 한다.
   - 다른 것이 있고 `CHANGELOG.md`의 "지금 상태"에 **아티팩트 반영 대기**라고 적혀 있으면, `make-artifact.py`로 만든 파일과 적힌 파일을 아티팩트에 올려 맞추고 상태를 "두 앱 같음"으로 고쳐 커밋한다.
   - 적혀 있지 않은 차이는 고치지 말고 파일 이름을 보고한다. 아티팩트에서 직접 고친 내용일 수 있다.
10. **보고**: 날짜, Part, 제목, 길이, 두 앱 반영 여부, 일치 점검 결과, 막힌 점만 짧게. 정답은 적지 않는다.
