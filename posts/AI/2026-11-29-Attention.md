---
title: Attention
tags:
  - f16
  - kv캐시
  - attention
draft: true
---

## Attention과 KV 캐시

LLM은 토큰을 하나 만들 때마다 앞에 나온 모든 토큰을 돌아보면서 어디를 얼마나 참고할지 계산해요. 이게 attention이에요.
이때 앞선 토큰들의 계산 결과(K, V)를 매번 다시 계산하지 않으려고 저장해 두는 곳이 KV 캐시예요. 문맥이 길어질수록 KV 캐시가 커지고, decode 한 번마다 읽어야 할 양도 늘어요.

## f16 attention (f16 KV 캐시)

KV 캐시를 16비트 부동소수점(f16)으로 저장하는 거예요. llama.cpp 기본값이고, f32보다 메모리를 절반만 써요.
그런데 CPU는 계산을 주로 f32로 해서, attention을 계산할 때마다 f16 → f32 변환이 필요해요.
x86 네이티브에는 이 변환을 SIMD로 빠르게 해 주는 F16C 명령이 있어요. 표준 Wasm SIMD에는 이 명령이 없어서 더 느린 방식으로 변환해야 해요.
그래서 문맥이 길어져 읽고 변환할 KV가 많아질수록 Wasm이 더 크게 느려져요.

## FA (FlashAttention)

attention을 작은 블록 단위로 나눠 계산해서 메모리를 오가는 양을 줄이는 기법이에요.
llama.cpp에서 이 경로를 켜고 끌 수 있고, 끄면 attention 계산 방식 자체가 바뀌어요.
