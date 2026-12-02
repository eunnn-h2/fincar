(() => {
  "use strict";

  const currentMonth = new Date().getMonth() + 1;

  // 차량별 최대 할인금액은 js/vehicle-discount-config.js에서 수정합니다.
  function getVehicleDiscountBadges(brand, car) {
    const amount = Number(window.AUTOGENIE_VEHICLE_DISCOUNTS?.[brand]?.[car]);
    if (!Number.isFinite(amount) || amount <= 0) return "";
    return `<span class="vehicle-card-item__promo">차량가 최대 ${amount.toLocaleString("ko-KR")}만원 할인</span>`;
  }

  // 현재 월은 화면 렌더링 시마다 계산합니다.
  // 탭을 오래 열어둔 상태에서 월이 바뀌어도 월별 할인 표시를 갱신합니다.
  function getCurrentDiscountMonth() {
    return new Date().getMonth() + 1;
  }

  function syncDisplayedDiscountMonths() {
    const label = `${getCurrentDiscountMonth()}월 할인율`;

    document.querySelectorAll(".monthly-discount-sticker").forEach((sticker) => {
      const monthElement = sticker.querySelector(".monthly-discount-sticker__month");
      if (monthElement) {
        monthElement.textContent = label;
      }

      const rate = sticker.querySelector(".monthly-discount-sticker__rate")?.textContent?.trim();
      if (rate) {
        sticker.setAttribute("aria-label", `${label} 최대 ${rate}`);
      }
    });

    document.querySelectorAll(".discount-rate dt").forEach((element) => {
      element.textContent = label;
    });
  }

  // 휴면 탭 복귀/브라우저 뒤로가기로 돌아오는 경우에도 최신 월을 표시합니다.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      syncDisplayedDiscountMonths();
    }
  });
  window.addEventListener("pageshow", syncDisplayedDiscountMonths);

  // 페이지를 계속 열어둔 경우에는 매분 확인합니다.
  window.setInterval(() => {
    if (!document.hidden) {
      syncDisplayedDiscountMonths();
    }
  }, 60 * 1000);



  function resetPageScroll() {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }

  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  // 초기 진입 시에만 한 번 맨 위에서 시작합니다.
  // load/pageshow 이후에는 사용자가 이미 선택하거나 스크롤했을 수 있으므로
  // 스크롤 위치를 다시 0으로 변경하지 않습니다.
  resetPageScroll();

  // 프로젝트 폴더가 어느 경로로 이동해도 에셋을 script.js 위치 기준으로 찾습니다.
  const scriptElement = document.currentScript;
  const scriptUrl = new URL(scriptElement?.src || "js/script.js", document.baseURI);
  const projectRootUrl = new URL("../", scriptUrl);

  // 설정 파일을 먼저 불러온 HTML과 기존 HTML 모두 지원합니다.
  // script.js와 같은 폴더에서 최신 할인금액을 읽어 옵니다.
  function loadVehicleDiscountConfig() {
    if (window.AUTOGENIE_VEHICLE_DISCOUNTS && typeof window.AUTOGENIE_VEHICLE_DISCOUNTS === "object") return;

    const configUrl = new URL("vehicle-discount-config.js", scriptUrl);
    configUrl.searchParams.set("v", String(Date.now()));
    const configScript = document.createElement("script");
    configScript.src = configUrl.href;
    configScript.async = true;
    if (scriptElement?.nonce) configScript.nonce = scriptElement.nonce;

    // 이미 화면에 표시된 차량 카드도 새 금액으로 갱신합니다.
    // 위저드 전체를 다시 렌더링하지 않아 선택값과 스크롤 위치를 유지합니다.
    configScript.addEventListener("load", () => {
      document.querySelectorAll(".vehicle-card-item[data-car-card][data-brand]").forEach(card => {
        const info = card.querySelector(".vehicle-card-item__info");
        if (!info) return;
        info.querySelectorAll(".vehicle-card-item__promo").forEach(badge => badge.remove());
        const badge = getVehicleDiscountBadges(card.dataset.brand, card.dataset.carCard);
        if (badge) info.insertAdjacentHTML("beforeend", badge);
      });
    }, { once: true });
    configScript.addEventListener("error", () => {
      console.warn("차량별 최대 할인금액 설정 파일을 불러오지 못했습니다.", configUrl.href);
    }, { once: true });
    document.head.appendChild(configScript);
  }

  loadVehicleDiscountConfig();

  function assetUrl(relativePath) {
    if (!relativePath) return "";

    try {
      return new URL(relativePath, projectRootUrl).href;
    } catch (error) {
      console.warn("에셋 경로를 해석하지 못했습니다.", relativePath, error);
      return relativePath;
    }
  }
  // URL 전용 진입은 로더 뒤에서 원하는 위치를 미리 완성합니다.
  let deepLinkedVehicleReady = false;
  const landingLoader = document.getElementById("landingLoader");
  if (landingLoader) {
    document.body.classList.add("loader-active");

    window.setTimeout(() => {
      if (deepLinkedVehicleReady) {
        // 로딩 커버가 아직 보이는 동안 스크롤 잠금을 풀고 즉시 위치를 맞춥니다.
        // 커버가 사라진 다음 스크롤하는 방식은 눈에 보이는 화면 이동을 유발합니다.
        document.body.classList.remove("loader-active");
        // 로더를 완전히 덮어둔 상태에서 실제 스크롤 좌표부터 맞춥니다.
        scrollDeepLinkedVehicleToCard();
        window.requestAnimationFrame(() => {
          // 스크롤 잠금 해제 후 브라우저 레이아웃 변경까지 반영합니다.
          scrollDeepLinkedVehicleToCard();
          window.requestAnimationFrame(() => {
            scrollDeepLinkedVehicleToCard();
            // 위치 조정이 끝난 다음에만 로더를 제거합니다.
            landingLoader.remove();
          });
        });
      } else {
        landingLoader.setAttribute("aria-hidden", "true");
      }

      window.setTimeout(() => {
        document.body.classList.remove("loader-active");
        landingLoader.remove();
      }, 400);
    }, 3000);
  }


/* =========================================================
   차량별 세부모델 직접 수정 방법
   각 차량의 detailModels만 수정하면 STEP 02 목록이 달라집니다.

   예시:
   "detailModels": [
     { "name": "2.5 가솔린", "trims": ["프리미엄", "익스클루시브", "캘리그래피"] },
     { "name": "3.5 가솔린", "trims": ["프리미엄", "익스클루시브"] }
   ]

   name  : 큰 세부모델 버튼명
   trims : 해당 세부모델을 눌렀을 때 표시되는 하위 트림 목록
========================================================= */
const vehicleCatalog = [
  {
    "name": "현대",
    "short": "HYUNDAI",
    "market": "domestic",
    "ownBackground": false,
    "cars": [
      {
        "name": "그랜저",
        "detailModels": [
          {
            "name": "2.5 가솔린",
            "trims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-393",
            "name": "트랜스미션 블루 펄",
            "hex": "#6D7480",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-트랜스미션 블루 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-391",
            "name": "에어로 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-에어로 실버 메탈릭.webp",
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-385",
            "name": "녹턴 그레이 메탈릭",
            "hex": "#262626",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-녹턴 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-390",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-386",
            "name": "바이오필릭 블루 펄",
            "hex": "#313343",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-바이오필릭 블루 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-388",
            "name": "아티스널 버건디 펄",
            "hex": "#6f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-아티스널 버건디 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-387",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-세레니티 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-384",
            "name": "녹턴 그레이 매트(무광 컬러)",
            "hex": "#262626",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-녹턴 그레이 매트(무광 컬러).webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-392",
            "name": "트랜스미션 블루 매트(무광 컬러)",
            "hex": "#6D7480",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-트랜스미션 블루 매트(무광 컬러).webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-389",
            "name": "아티스널 버건디 펄(무광컬러)",
            "hex": "#6f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-아티스널 버건지 매트(무광 컬러).webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.5 가솔린|프리미엄",
              "2.5 가솔린|익스클루시브",
              "2.5 가솔린|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          }
        ]
      },
      {
        "name": "그랜저 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-524",
            "name": "트랜스미션 블루 펄",
            "hex": "#6D7480",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-트랜스미션 블루 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-522",
            "name": "에어로 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-에어로 실버 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-516",
            "name": "녹턴 그레이 메탈릭",
            "hex": "#262626",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-녹턴 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-521",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-517",
            "name": "바이오필릭 블루 펄",
            "hex": "#313343",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-바이오필릭 블루 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-519",
            "name": "아티스널 버건디 펄",
            "hex": "#6f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-아티스널 버건디 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-518",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-세레니티 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-515",
            "name": "녹턴 그레이 매트(무광 컬러)",
            "hex": "#262626",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-녹턴 그레이 매트(무광 컬러).webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-523",
            "name": "트랜스미션 블루 매트(무광 컬러)",
            "hex": "#6D7480",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-트랜스미션 블루 매트(무광 컬러).webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-520",
            "name": "아티스널 버건디 펄(무광컬러)",
            "hex": "#6f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/그랜저-아티스널 버건지 매트(무광 컬러).webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|프리미엄",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|캘리그래피"
            ],
            "allowedTrims": [
              "프리미엄",
              "익스클루시브",
              "캘리그래피"
            ]
          }
        ]
      },
      {
        "name": "베뉴",
        "detailModels": [
          {
            "name": "1.6 가솔린",
            "trims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-400",
            "name": "퀀텀 실버 펄",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-퀀텀 실버 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM",
              "1.6 가솔린|FLUX"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          },
          {
            "id": "paint-399",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM",
              "1.6 가솔린|FLUX"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          },
          {
            "id": "paint-396",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-쉬머링 실버 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM"
            ]
          },
          {
            "id": "paint-398",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM",
              "1.6 가솔린|FLUX"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          },
          {
            "id": "paint-395",
            "name": "미라지 그린",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-미라지 그린.webp",
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM",
              "1.6 가솔린|FLUX"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          },
          {
            "id": "paint-394",
            "name": "데님 블루 펄",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-데님 블루 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM",
              "1.6 가솔린|FLUX"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          },
          {
            "id": "paint-397",
            "name": "아틀라스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/베뉴-아틀라스 화이트.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "1.6 가솔린|Smart",
              "1.6 가솔린|PREMIUM",
              "1.6 가솔린|FLUX"
            ],
            "allowedTrims": [
              "Smart",
              "PREMIUM",
              "FLUX"
            ]
          }
        ]
      },
      {
        "name": "스타리아",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "3.5 LPG 투어러",
            "trims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-406",
            "name": "클래지 블루 펄",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-클래지 블루 펄.webp",
            "allowedConfigurations": [
              "3.5 LPG 투어러|Smart (11인승)",
              "3.5 LPG 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-404",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "3.5 LPG 투어러|Smart (11인승)",
              "3.5 LPG 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-402",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-쉬머링 실버 메탈릭.webp",
            "allowedConfigurations": [
              "3.5 LPG 투어러|Smart (11인승)",
              "3.5 LPG 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-401",
            "name": "다이나믹 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-다이나믹 옐로우.webp",
            "allowedConfigurations": [
              "3.5 LPG 투어러|Smart (11인승)",
              "3.5 LPG 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-403",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "3.5 LPG 투어러|Smart (11인승)",
              "3.5 LPG 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-405",
            "name": "크리미 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-크리미 화이트.webp",
            "allowedConfigurations": [
              "3.5 LPG 투어러|Smart (11인승)",
              "3.5 LPG 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          }
        ]
      },
      {
        "name": "스타리아 하이브리드",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "1.6 HEV 투어러",
            "trims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-530",
            "name": "클래지 블루 펄",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-클래지 블루 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV 투어러|Smart (11인승)",
              "1.6 HEV 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-528",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV 투어러|Smart (11인승)",
              "1.6 HEV 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-526",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-쉬머링 실버 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 HEV 투어러|Smart (11인승)",
              "1.6 HEV 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-525",
            "name": "다이나믹 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-다이나믹 옐로우.webp",
            "allowedConfigurations": [
              "1.6 HEV 투어러|Smart (11인승)",
              "1.6 HEV 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-527",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV 투어러|Smart (11인승)",
              "1.6 HEV 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          },
          {
            "id": "paint-529",
            "name": "크리미 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/스타리아-크리미 화이트.webp",
            "allowedConfigurations": [
              "1.6 HEV 투어러|Smart (11인승)",
              "1.6 HEV 투어러|Modern (11인승)"
            ],
            "allowedTrims": [
              "Smart (11인승)",
              "Modern (11인승)"
            ]
          }
        ]
      },
      {
        "name": "싼타페",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보",
            "trims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "name": "2.5 가솔린 터보 AWD",
            "trims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-407",
            "name": "사이버 세이지 펄",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-사이버 세이지 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|익스클루시브",
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|H-Pick",
              "2.5 가솔린 터보|캘리그래피",
              "2.5 가솔린 터보 AWD|익스클루시브",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|H-Pick",
              "2.5 가솔린 터보 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-410",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|익스클루시브",
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|H-Pick",
              "2.5 가솔린 터보|캘리그래피",
              "2.5 가솔린 터보 AWD|익스클루시브",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|H-Pick",
              "2.5 가솔린 터보 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-408",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|익스클루시브",
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|H-Pick",
              "2.5 가솔린 터보|캘리그래피",
              "2.5 가솔린 터보 AWD|익스클루시브",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|H-Pick",
              "2.5 가솔린 터보 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-411",
            "name": "크리미 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-크리미 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|익스클루시브",
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|H-Pick",
              "2.5 가솔린 터보|캘리그래피",
              "2.5 가솔린 터보 AWD|익스클루시브",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|H-Pick",
              "2.5 가솔린 터보 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-409",
            "name": "얼씨 브레스 메탈릭 매트",
            "hex": "#745755",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-얼씨 브레스 메탈릭 매트.webp",
            "surcharge": 200000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|익스클루시브",
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|H-Pick",
              "2.5 가솔린 터보|캘리그래피",
              "2.5 가솔린 터보 AWD|익스클루시브",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|H-Pick",
              "2.5 가솔린 터보 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          }
        ]
      },
      {
        "name": "싼타페 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "name": "1.6 HEV AWD",
            "trims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-531",
            "name": "사이버 세이지 펄",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-사이버 세이지 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|익스클루시브",
              "1.6 HEV|프레스티지",
              "1.6 HEV|H-Pick",
              "1.6 HEV|캘리그래피",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-534",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|익스클루시브",
              "1.6 HEV|프레스티지",
              "1.6 HEV|H-Pick",
              "1.6 HEV|캘리그래피",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-532",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|익스클루시브",
              "1.6 HEV|프레스티지",
              "1.6 HEV|H-Pick",
              "1.6 HEV|캘리그래피",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-535",
            "name": "크리미 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-크리미 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV|익스클루시브",
              "1.6 HEV|프레스티지",
              "1.6 HEV|H-Pick",
              "1.6 HEV|캘리그래피",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-533",
            "name": "얼씨 브레스 메탈릭 매트",
            "hex": "#745755",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/싼타페-얼씨 브레스 메탈릭 매트.webp",
            "surcharge": 200000,
            "allowedConfigurations": [
              "1.6 HEV|익스클루시브",
              "1.6 HEV|프레스티지",
              "1.6 HEV|H-Pick",
              "1.6 HEV|캘리그래피",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "프레스티지",
              "H-Pick",
              "캘리그래피"
            ]
          }
        ]
      },
      {
        "name": "쏘나타",
        "detailModels": [
          {
            "name": "1.6 가솔린 터보",
            "trims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-417",
            "name": "얼티메이트 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-얼티메이트 레드 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-416",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-414",
            "name": "바이오 필릭 블루 펄",
            "hex": "#1E1F28",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-바이오 필릭 블루 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-413",
            "name": "녹턴 그레이 메탈릭",
            "hex": "#3C4041",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-녹턴 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-419",
            "name": "트랜스 미션 블루 펄",
            "hex": "#696E7A",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-트랜스 미션 블루 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-415",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-세레니티 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-412",
            "name": "녹턴 그레이 매트",
            "hex": "#3C4041",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-녹턴 그레이 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-418",
            "name": "에어로 실버 매트",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-에어로 실버 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|S",
              "1.6 가솔린 터보|Exclusive",
              "1.6 가솔린 터보|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          }
        ]
      },
      {
        "name": "쏘나타 하이브리드",
        "detailModels": [
          {
            "name": "2.0 HEV",
            "trims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-541",
            "name": "얼티메이트 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-얼티메이트 레드 메탈릭.webp",
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-540",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-538",
            "name": "바이오 필릭 블루 펄",
            "hex": "#1E1F28",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-바이오 필릭 블루 펄.webp",
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-537",
            "name": "녹턴 그레이 메탈릭",
            "hex": "#3C4041",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-녹턴 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-543",
            "name": "트랜스 미션 블루 펄",
            "hex": "#696E7A",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-트랜스 미션 블루 펄.webp",
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-539",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-세레니티 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-536",
            "name": "녹턴 그레이 매트",
            "hex": "#3C4041",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-녹턴 그레이 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          },
          {
            "id": "paint-542",
            "name": "에어로 실버 매트",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/쏘나타-에어로 실버 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.0 HEV|Premium",
              "2.0 HEV|S",
              "2.0 HEV|Exclusive",
              "2.0 HEV|Inspiration"
            ],
            "allowedTrims": [
              "Premium",
              "S",
              "Exclusive",
              "Inspiration"
            ]
          }
        ]
      },
      {
        "name": "아반떼",
        "detailModels": [
          {
            "name": "2.0 가솔린",
            "trims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-avante-v2r",
            "name": "볼케닉 레드 펄",
            "hex": "#b12614",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-볼케닉 레드 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-424",
            "name": "어비스 블랙 펄",
            "hex": "#202323",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-어비스 블랙 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-425",
            "name": "에코트로닉 그레이펄",
            "hex": "#57595b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-에코트로닉 그레이펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-vc2",
            "name": "고요 카퍼 펄",
            "hex": "#b0a297",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-고요 카퍼 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-qgp",
            "name": "퀀텀 실버 펄",
            "hex": "#949697",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-퀀텀 실버 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-g2h",
            "name": "그라펜 그린 펄",
            "hex": "#66716d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-그라펜 그린 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-423",
            "name": "아틀라스 화이트",
            "hex": "#e5e4e3",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-아틀라스 화이트.webp?v=20261116-avante-colors-01",
            "surcharge": 100000,
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-kkp",
            "name": "코디악 블루 매트",
            "hex": "#555db2",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-코디악 블루 매트.webp?v=20261116-avante-colors-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-raf",
            "name": "랩터 그레이 매트",
            "hex": "#615c55",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼-랩터 그레이 매트.webp?v=20261116-avante-colors-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.0 가솔린|모던",
              "2.0 가솔린|프리미엄",
              "2.0 가솔린|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          }
        ]
      },
      {
        "name": "아반떼 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-avante-hybrid-v2r",
            "name": "볼케닉 레드 펄",
            "hex": "#b12614",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-볼케닉 레드 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-548",
            "name": "어비스 블랙 펄",
            "hex": "#202323",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-어비스 블랙 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-549",
            "name": "에코트로닉 그레이펄",
            "hex": "#57595b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-에코트로닉 그레이펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-hybrid-vc2",
            "name": "고요 카퍼 펄",
            "hex": "#b0a297",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-고요 카퍼 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-hybrid-qgp",
            "name": "퀀텀 실버 펄",
            "hex": "#949697",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-퀀텀 실버 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-hybrid-g2h",
            "name": "그라펜 그린 펄",
            "hex": "#66716d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-그라펜 그린 펄.webp?v=20261116-avante-colors-01",
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-547",
            "name": "아틀라스 화이트",
            "hex": "#e5e4e3",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-아틀라스 화이트.webp?v=20261116-avante-colors-01",
            "surcharge": 100000,
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-hybrid-kkp",
            "name": "코디악 블루 매트",
            "hex": "#555db2",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-코디악 블루 매트.webp?v=20261116-avante-colors-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-avante-hybrid-raf",
            "name": "랩터 그레이 매트",
            "hex": "#615c55",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아반떼 하이브리드-랩터 그레이 매트.webp?v=20261116-avante-colors-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|모던",
              "1.6 HEV|프리미엄",
              "1.6 HEV|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          }
        ]
      },
      {
        "name": "아이오닉5",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "E-Value +"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "E-Lite",
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "name": "Long Range AWD",
            "trims": [
              "E-Lite",
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "name": "Long Range N라인",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "Long Range AWD N라인",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-433",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Long Range|E-Lite",
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|E-Lite",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션",
              "Long Range N라인|A/T",
              "Long Range AWD N라인|A/T"
            ],
            "allowedTrims": [
              "E-Value +",
              "E-Lite",
              "모던",
              "프리미엄",
              "인스퍼레이션",
              "A/T"
            ]
          },
          {
            "id": "paint-432",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Long Range|E-Lite",
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|E-Lite",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션",
              "Long Range N라인|A/T",
              "Long Range AWD N라인|A/T"
            ],
            "allowedTrims": [
              "E-Value +",
              "E-Lite",
              "모던",
              "프리미엄",
              "인스퍼레이션",
              "A/T"
            ]
          },
          {
            "id": "paint-429",
            "name": "사이버 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-사이버 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Long Range|E-Lite",
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|E-Lite",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션",
              "Long Range N라인|A/T",
              "Long Range AWD N라인|A/T"
            ],
            "allowedTrims": [
              "E-Value +",
              "E-Lite",
              "모던",
              "프리미엄",
              "인스퍼레이션",
              "A/T"
            ]
          },
          {
            "id": "paint-431",
            "name": "아틀라스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-아틀라스 화이트.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Long Range|E-Lite",
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|E-Lite",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션",
              "Long Range N라인|A/T",
              "Long Range AWD N라인|A/T"
            ],
            "allowedTrims": [
              "E-Value +",
              "E-Lite",
              "모던",
              "프리미엄",
              "인스퍼레이션",
              "A/T"
            ]
          },
          {
            "id": "paint-427",
            "name": "디지털 틸 그린 펄",
            "hex": "#1C403F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-디지털 틸 그린 펄.webp",
            "allowedConfigurations": [
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-428",
            "name": "루시드 블루 펄",
            "hex": "#58697C",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-루시드 블루 펄.webp",
            "allowedConfigurations": [
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-426",
            "name": "그래비티 골드 매트",
            "hex": "#AAAAA4",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-그래비티 골드 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션",
              "Long Range N라인|A/T",
              "Long Range AWD N라인|A/T"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션",
              "A/T"
            ]
          },
          {
            "id": "paint-430",
            "name": "셀라돈 그레이 매트",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-셀라돈 그레이 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-434",
            "name": "프로스티드 브라운 매트",
            "hex": "#7E7C76",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉5-프로스티드 브라운 매트.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Long Range|모던",
              "Long Range|프리미엄",
              "Long Range|인스퍼레이션",
              "Long Range AWD|모던",
              "Long Range AWD|프리미엄",
              "Long Range AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "모던",
              "프리미엄",
              "인스퍼레이션"
            ]
          }
        ]
      },
      {
        "name": "아이오닉6",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "E-Value +",
              "Exclusive",
              "Prestige"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "E-Lite",
              "Exclusive",
              "Prestige"
            ]
          },
          {
            "name": "Long Range AWD",
            "trims": [
              "E-Lite",
              "Exclusive",
              "Prestige"
            ]
          },
          {
            "name": "Long Range N라인",
            "trims": [
              "Exclusive",
              "Prestige"
            ]
          },
          {
            "name": "Long Range AWD N라인",
            "trims": [
              "Exclusive",
              "Prestige"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-436",
            "name": "녹턴 그레이 메탈릭",
            "hex": "#3A4347",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉6-녹턴 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Exclusive",
              "Standard|Prestige",
              "Long Range|E-Lite",
              "Long Range|Exclusive",
              "Long Range|Prestige",
              "Long Range AWD|E-Lite",
              "Long Range AWD|Exclusive",
              "Long Range AWD|Prestige",
              "Long Range N라인|Exclusive",
              "Long Range N라인|Prestige",
              "Long Range AWD N라인|Exclusive",
              "Long Range AWD N라인|Prestige"
            ],
            "allowedTrims": [
              "E-Value +",
              "Exclusive",
              "Prestige",
              "E-Lite"
            ]
          },
          {
            "id": "paint-440",
            "name": "트랜스미션 블루 펄",
            "hex": "#556174",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉6-트랜스미션 블루 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Exclusive",
              "Standard|Prestige",
              "Long Range|E-Lite",
              "Long Range|Exclusive",
              "Long Range|Prestige",
              "Long Range AWD|E-Lite",
              "Long Range AWD|Exclusive",
              "Long Range AWD|Prestige"
            ],
            "allowedTrims": [
              "E-Value +",
              "Exclusive",
              "Prestige",
              "E-Lite"
            ]
          },
          {
            "id": "paint-437",
            "name": "바이오 필릭 블루 펄",
            "hex": "#3C4053",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉6-바이오 필릭 블루 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Exclusive",
              "Standard|Prestige",
              "Long Range|E-Lite",
              "Long Range|Exclusive",
              "Long Range|Prestige",
              "Long Range AWD|E-Lite",
              "Long Range AWD|Exclusive",
              "Long Range AWD|Prestige"
            ],
            "allowedTrims": [
              "E-Value +",
              "Exclusive",
              "Prestige",
              "E-Lite"
            ]
          },
          {
            "id": "paint-439",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉6-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Exclusive",
              "Standard|Prestige",
              "Long Range|E-Lite",
              "Long Range|Exclusive",
              "Long Range|Prestige",
              "Long Range AWD|E-Lite",
              "Long Range AWD|Exclusive",
              "Long Range AWD|Prestige",
              "Long Range N라인|Exclusive",
              "Long Range N라인|Prestige",
              "Long Range AWD N라인|Exclusive",
              "Long Range AWD N라인|Prestige"
            ],
            "allowedTrims": [
              "E-Value +",
              "Exclusive",
              "Prestige",
              "E-Lite"
            ]
          },
          {
            "id": "paint-438",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉6-세레니티 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Exclusive",
              "Standard|Prestige",
              "Long Range|E-Lite",
              "Long Range|Exclusive",
              "Long Range|Prestige",
              "Long Range AWD|E-Lite",
              "Long Range AWD|Exclusive",
              "Long Range AWD|Prestige",
              "Long Range N라인|Exclusive",
              "Long Range N라인|Prestige",
              "Long Range AWD N라인|Exclusive",
              "Long Range AWD N라인|Prestige"
            ],
            "allowedTrims": [
              "E-Value +",
              "Exclusive",
              "Prestige",
              "E-Lite"
            ]
          },
          {
            "id": "paint-435",
            "name": "그래비티 골드 매트",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉6-그래비티 골드 매트.webp",
            "surcharge": 200000,
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Exclusive",
              "Standard|Prestige",
              "Long Range|E-Lite",
              "Long Range|Exclusive",
              "Long Range|Prestige",
              "Long Range AWD|E-Lite",
              "Long Range AWD|Exclusive",
              "Long Range AWD|Prestige",
              "Long Range N라인|Exclusive",
              "Long Range N라인|Prestige",
              "Long Range AWD N라인|Exclusive",
              "Long Range AWD N라인|Prestige"
            ],
            "allowedTrims": [
              "E-Value +",
              "Exclusive",
              "Prestige",
              "E-Lite"
            ]
          }
        ]
      },
      {
        "name": "아이오닉9",
        "detailModels": [
          {
            "name": "EV 항속형",
            "trims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "name": "EV 항속형 AWD",
            "trims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "name": "EV 성능형 AWD",
            "trims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-445",
            "name": "셀라돈 그레이 메탈릭",
            "hex": "#8FA5A7",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-셀라돈 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "EV 항속형|익스클루시브 (7인승)",
              "EV 항속형|프레스티지 (7인승)",
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|익스클루시브 (7인승)",
              "EV 항속형 AWD|프레스티지 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|익스클루시브 (7인승)",
              "EV 성능형 AWD|프레스티지 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "id": "paint-446",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "EV 항속형|익스클루시브 (7인승)",
              "EV 항속형|프레스티지 (7인승)",
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|익스클루시브 (7인승)",
              "EV 항속형 AWD|프레스티지 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|익스클루시브 (7인승)",
              "EV 성능형 AWD|프레스티지 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "id": "paint-442",
            "name": "녹턴 그레이 메탈릭",
            "hex": "#616B73",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-녹턴 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "EV 항속형|익스클루시브 (7인승)",
              "EV 항속형|프레스티지 (7인승)",
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|익스클루시브 (7인승)",
              "EV 항속형 AWD|프레스티지 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|익스클루시브 (7인승)",
              "EV 성능형 AWD|프레스티지 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "id": "paint-447",
            "name": "이오노스피어 그린 펄",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-이오노스피어 그린 펄.webp",
            "allowedConfigurations": [
              "EV 항속형|익스클루시브 (7인승)",
              "EV 항속형|프레스티지 (7인승)",
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|익스클루시브 (7인승)",
              "EV 항속형 AWD|프레스티지 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|익스클루시브 (7인승)",
              "EV 성능형 AWD|프레스티지 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "id": "paint-443",
            "name": "세레니티 화이트 펄",
            "hex": "#C3CBD4",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-세레니티 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "EV 항속형|익스클루시브 (7인승)",
              "EV 항속형|프레스티지 (7인승)",
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|익스클루시브 (7인승)",
              "EV 항속형 AWD|프레스티지 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|익스클루시브 (7인승)",
              "EV 성능형 AWD|프레스티지 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "id": "paint-441",
            "name": "녹턴 그레이 매트",
            "hex": "#616B73",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-녹턴 그레이 매트.webp",
            "surcharge": 200000,
            "allowedConfigurations": [
              "EV 항속형|익스클루시브 (7인승)",
              "EV 항속형|프레스티지 (7인승)",
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|익스클루시브 (7인승)",
              "EV 항속형 AWD|프레스티지 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|익스클루시브 (7인승)",
              "EV 성능형 AWD|프레스티지 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "익스클루시브 (7인승)",
              "프레스티지 (7인승)",
              "캘리그래피 (7인승)"
            ]
          },
          {
            "id": "paint-444",
            "name": "셀라돈 그레이 매트",
            "hex": "#8FA5A7",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/아이오닉9-셀라돈 그레이 매트.webp",
            "surcharge": 200000,
            "allowedConfigurations": [
              "EV 항속형|캘리그래피 (7인승)",
              "EV 항속형 AWD|캘리그래피 (7인승)",
              "EV 성능형 AWD|캘리그래피 (7인승)"
            ],
            "allowedTrims": [
              "캘리그래피 (7인승)"
            ]
          }
        ]
      },
      {
        "name": "캐스퍼",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "1.0 가솔린",
            "trims": [
              "스마트",
              "디 에센셜",
              "인스퍼레이션"
            ]
          },
          {
            "name": "1.0 가솔린 터보",
            "trims": [
              "스마트",
              "디 에센셜",
              "인스퍼레이션"
            ]
          },
          {
            "name": "1.0 가솔린 밴",
            "trims": [
              "스마트",
              "스마트 초이스"
            ]
          },
          {
            "name": "1.0 가솔린 터보 밴",
            "trims": [
              "스마트",
              "스마트 초이스"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-450",
            "name": "언블리치드 아이보리",
            "hex": "#d8d0bf",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-언블리치드 아이보리.webp",
            "allowedConfigurations": [
              "1.0 가솔린|스마트",
              "1.0 가솔린|디 에센셜",
              "1.0 가솔린|인스퍼레이션",
              "1.0 가솔린 터보|스마트",
              "1.0 가솔린 터보|디 에센셜",
              "1.0 가솔린 터보|인스퍼레이션",
              "1.0 가솔린 밴|스마트",
              "1.0 가솔린 밴|스마트 초이스",
              "1.0 가솔린 터보 밴|스마트",
              "1.0 가솔린 터보 밴|스마트 초이스"
            ],
            "allowedTrims": [
              "스마트",
              "디 에센셜",
              "인스퍼레이션",
              "스마트 초이스"
            ]
          },
          {
            "id": "paint-449",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.0 가솔린|스마트",
              "1.0 가솔린|디 에센셜",
              "1.0 가솔린|인스퍼레이션",
              "1.0 가솔린 터보|스마트",
              "1.0 가솔린 터보|디 에센셜",
              "1.0 가솔린 터보|인스퍼레이션",
              "1.0 가솔린 밴|스마트",
              "1.0 가솔린 밴|스마트 초이스",
              "1.0 가솔린 터보 밴|스마트",
              "1.0 가솔린 터보 밴|스마트 초이스"
            ],
            "allowedTrims": [
              "스마트",
              "디 에센셜",
              "인스퍼레이션",
              "스마트 초이스"
            ]
          },
          {
            "id": "paint-448",
            "name": "아틀라스 화이트",
            "hex": "#F9FBFC",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-아틀라스 화이트.webp",
            "allowedConfigurations": [
              "1.0 가솔린|스마트",
              "1.0 가솔린|디 에센셜",
              "1.0 가솔린|인스퍼레이션",
              "1.0 가솔린 터보|스마트",
              "1.0 가솔린 터보|디 에센셜",
              "1.0 가솔린 터보|인스퍼레이션",
              "1.0 가솔린 밴|스마트",
              "1.0 가솔린 밴|스마트 초이스",
              "1.0 가솔린 터보 밴|스마트",
              "1.0 가솔린 터보 밴|스마트 초이스"
            ],
            "allowedTrims": [
              "스마트",
              "디 에센셜",
              "인스퍼레이션",
              "스마트 초이스"
            ]
          },
          {
            "id": "paint-451",
            "name": "톰보이 카키",
            "hex": "#5e6452",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-톰보이 카키.webp",
            "allowedConfigurations": [
              "1.0 가솔린|스마트",
              "1.0 가솔린|디 에센셜",
              "1.0 가솔린|인스퍼레이션",
              "1.0 가솔린 터보|스마트",
              "1.0 가솔린 터보|디 에센셜",
              "1.0 가솔린 터보|인스퍼레이션",
              "1.0 가솔린 밴|스마트",
              "1.0 가솔린 밴|스마트 초이스",
              "1.0 가솔린 터보 밴|스마트",
              "1.0 가솔린 터보 밴|스마트 초이스"
            ],
            "allowedTrims": [
              "스마트",
              "디 에센셜",
              "인스퍼레이션",
              "스마트 초이스"
            ]
          }
        ]
      },
      {
        "name": "캐스퍼 일렉트릭",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "EV 42.0kWh",
            "trims": [
              "프리미엄"
            ]
          },
          {
            "name": "EV 49.0kWh",
            "trims": [
              "인스퍼레이션",
              "크로스",
              "라운지"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-551",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "EV 42.0kWh|프리미엄",
              "EV 49.0kWh|인스퍼레이션",
              "EV 49.0kWh|크로스",
              "EV 49.0kWh|라운지"
            ],
            "allowedTrims": [
              "프리미엄",
              "인스퍼레이션",
              "크로스",
              "라운지"
            ]
          },
          {
            "id": "paint-552",
            "name": "언블리치드 아이보리",
            "hex": "#d8d0bf",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-언블리치드 아이보리.webp",
            "allowedConfigurations": [
              "EV 42.0kWh|프리미엄",
              "EV 49.0kWh|인스퍼레이션",
              "EV 49.0kWh|크로스",
              "EV 49.0kWh|라운지"
            ],
            "allowedTrims": [
              "프리미엄",
              "인스퍼레이션",
              "크로스",
              "라운지"
            ]
          },
          {
            "id": "paint-550",
            "name": "아틀라스 화이트",
            "hex": "#F9FBFC",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-아틀라스 화이트.webp",
            "allowedConfigurations": [
              "EV 42.0kWh|프리미엄",
              "EV 49.0kWh|인스퍼레이션",
              "EV 49.0kWh|크로스",
              "EV 49.0kWh|라운지"
            ],
            "allowedTrims": [
              "프리미엄",
              "인스퍼레이션",
              "크로스",
              "라운지"
            ]
          },
          {
            "id": "paint-553",
            "name": "톰보이 카키",
            "hex": "#5e6452",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/캐스퍼-톰보이 카키.webp",
            "allowedConfigurations": [
              "EV 42.0kWh|프리미엄",
              "EV 49.0kWh|인스퍼레이션",
              "EV 49.0kWh|크로스",
              "EV 49.0kWh|라운지"
            ],
            "allowedTrims": [
              "프리미엄",
              "인스퍼레이션",
              "크로스",
              "라운지"
            ]
          }
        ]
      },
      {
        "name": "코나",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "1.6 가솔린 터보",
            "trims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration"
            ]
          },
          {
            "name": "1.6 가솔린 터보 N라인",
            "trims": [
              "N Line Inspiration"
            ]
          },
          {
            "name": "1.6 가솔린 터보 4WD",
            "trims": [
              "Premium",
              "Inspiration"
            ]
          },
          {
            "name": "1.6 가솔린 터보 4WD N라인",
            "trims": [
              "N Line Inspiration"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-455",
            "name": "아틀라스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-아틀라스 화이트.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-458",
            "name": "에코트로닉 그레이 펄",
            "hex": "#3F3F3F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-457",
            "name": "얼티메이트 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-얼티메이트 레드 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-453",
            "name": "미라지 그린",
            "hex": "#68726F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-미라지 그린.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-456",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-452",
            "name": "네오테릭 옐로우",
            "hex": "#b9cb58",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-네오테릭 옐로우.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-454",
            "name": "사이버 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-사이버 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 가솔린 터보|Modern",
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|Premium",
              "1.6 가솔린 터보|Inspiration",
              "1.6 가솔린 터보 N라인|N Line Inspiration",
              "1.6 가솔린 터보 4WD|Premium",
              "1.6 가솔린 터보 4WD|Inspiration",
              "1.6 가솔린 터보 4WD N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          }
        ]
      },
      {
        "name": "코나 하이브리드",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration"
            ]
          },
          {
            "name": "1.6 HEV N라인",
            "trims": [
              "N Line Inspiration"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-557",
            "name": "아틀라스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-아틀라스 화이트.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-560",
            "name": "에코트로닉 그레이 펄",
            "hex": "#3F3F3F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-559",
            "name": "얼티메이트 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-얼티메이트 레드 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-555",
            "name": "미라지 그린",
            "hex": "#68726F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-미라지 그린.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-558",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-554",
            "name": "네오테릭 옐로우",
            "hex": "#b9cb58",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-네오테릭 옐로우.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-556",
            "name": "사이버 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나-사이버 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "1.6 HEV|Modern",
              "1.6 HEV|H-Pick",
              "1.6 HEV|Premium",
              "1.6 HEV|Inspiration",
              "1.6 HEV N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "Modern",
              "H-Pick",
              "Premium",
              "Inspiration",
              "N Line Inspiration"
            ]
          }
        ]
      },
      {
        "name": "코나 일렉트릭",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "E-Value +",
              "Premium"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "Modern Plus",
              "Premium",
              "Inspiration"
            ]
          },
          {
            "name": "Long Range N라인",
            "trims": [
              "N Line Inspiration"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-561",
            "name": "네오테릭 옐로우",
            "hex": "#b9cb58",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-네오테릭 옐로우.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-567",
            "name": "에코트로닉 그레이 펄",
            "hex": "#3F3F3F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-에코트로닉 그레이 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-562",
            "name": "미라지 그린",
            "hex": "#68726F",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-미라지그린.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-609",
            "name": "메타 블루 펄",
            "hex": "#999bc3",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-메타블루 펄.webp",
            "surcharge": 0,
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-564",
            "name": "아틀라스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-아틀라스 화이트.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-566",
            "name": "얼티메이트 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-얼티메이트 레드 메탈릭.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-565",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-어비스 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          },
          {
            "id": "paint-563",
            "name": "사이버 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/코나 일렉트릭-사이버 그레이 메탈릭.webp",
            "allowedConfigurations": [
              "Standard|E-Value +",
              "Standard|Premium",
              "Long Range|Modern Plus",
              "Long Range|Premium",
              "Long Range|Inspiration",
              "Long Range N라인|N Line Inspiration"
            ],
            "allowedTrims": [
              "E-Value +",
              "Premium",
              "Modern Plus",
              "Inspiration",
              "N Line Inspiration"
            ]
          }
        ]
      },
      {
        "name": "투싼",
        "detailModels": [
          {
            "name": "1.6 가솔린 터보",
            "trims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "name": "1.6 가솔린 터보 AWD",
            "trims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-459",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-쉬머링 실버 메탈릭.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-461",
            "name": "에코트로닉 그레이 펄",
            "hex": "#434842",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-에코트로닉 그레이 펄.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-610",
            "name": "드리프트우드 그레이 메탈릭",
            "hex": "#8b8881",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-드리프트우드 그레이 메탈릭.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-611",
            "name": "고요 카퍼 펄",
            "hex": "#87746b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-고요 카퍼 펄.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-463",
            "name": "팬텀 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-팬텀 블랙 펄.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-612",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-세레니티 화이트 펄.webp?v=20261126-tucson-01",
            "surcharge": 100000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-613",
            "name": "레드록 오렌지 매트",
            "hex": "#b65d3f",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-레드록 오렌지 매트.webp?v=20261126-tucson-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-614",
            "name": "드리프트우드 그레이 매트",
            "hex": "#8b8881",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-드리프트우드 그레이 매트.webp?v=20261126-tucson-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|H-Pick",
              "1.6 가솔린 터보|익스클루시브",
              "1.6 가솔린 터보|인스퍼레이션",
              "1.6 가솔린 터보 AWD|H-Pick",
              "1.6 가솔린 터보 AWD|익스클루시브",
              "1.6 가솔린 터보 AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "투싼 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "name": "1.6 HEV AWD",
            "trims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-568",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-쉬머링 실버 메탈릭.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-570",
            "name": "에코트로닉 그레이 펄",
            "hex": "#434842",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-에코트로닉 그레이 펄.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-615",
            "name": "드리프트우드 그레이 메탈릭",
            "hex": "#8b8881",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-드리프트우드 그레이 메탈릭.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-616",
            "name": "고요 카퍼 펄",
            "hex": "#87746b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-고요 카퍼 펄.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-572",
            "name": "팬텀 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-팬텀 블랙 펄.webp?v=20261126-tucson-01",
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-617",
            "name": "세레니티 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-세레니티 화이트 펄.webp?v=20261126-tucson-01",
            "surcharge": 100000,
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-618",
            "name": "레드록 오렌지 매트",
            "hex": "#b65d3f",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-레드록 오렌지 매트.webp?v=20261126-tucson-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          },
          {
            "id": "paint-619",
            "name": "드리프트우드 그레이 매트",
            "hex": "#8b8881",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/투싼-드리프트우드 그레이 매트.webp?v=20261126-tucson-01",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|H-Pick",
              "1.6 HEV|익스클루시브",
              "1.6 HEV|인스퍼레이션",
              "1.6 HEV AWD|H-Pick",
              "1.6 HEV AWD|익스클루시브",
              "1.6 HEV AWD|인스퍼레이션"
            ],
            "allowedTrims": [
              "H-Pick",
              "익스클루시브",
              "인스퍼레이션"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "팰리세이드",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보 9인승",
            "trims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          },
          {
            "name": "2.5 가솔린 터보 9인승 AWD",
            "trims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-469",
            "name": "캐스트 아이언 브라운 펄",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-캐스트 아이언 브라운 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-467",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-어비스 블랙 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승|하이루프",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|하이루프"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          },
          {
            "id": "paint-466",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-쉬머링 실버 메탈릭.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-620",
            "name": "타이탄 차콜 펄",
            "hex": "#55575b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-타이탄 차콜 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-468",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-에코트로닉 그레이 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-471",
            "name": "클래지 블루 펄",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-클래지 블루 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-470",
            "name": "크리미 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-크리미 화이트 펄.webp?v=20261126-palisade-01",
            "surcharge": 90000,
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|익스클루시브",
              "2.5 가솔린 터보 9인승|H-Pick",
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승|하이루프",
              "2.5 가솔린 터보 9인승 AWD|익스클루시브",
              "2.5 가솔린 터보 9인승 AWD|H-Pick",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|하이루프"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          },
          {
            "id": "paint-465",
            "name": "로버스트 에메랄드 펄",
            "hex": "#355c4b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-로버스트 에메랄드 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보 9인승|캘리그래피",
              "2.5 가솔린 터보 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "캘리그래피"
            ]
          }
        ]
      },
      {
        "name": "팰리세이드 하이브리드",
        "detailModels": [
          {
            "name": "2.5 HEV 9인승",
            "trims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          },
          {
            "name": "2.5 HEV 9인승 AWD",
            "trims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-578",
            "name": "캐스트 아이언 브라운 펄",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-캐스트 아이언 브라운 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-576",
            "name": "어비스 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-어비스 블랙 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승|하이루프",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피",
              "2.5 HEV 9인승 AWD|하이루프"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          },
          {
            "id": "paint-575",
            "name": "쉬머링 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-쉬머링 실버 메탈릭.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-621",
            "name": "타이탄 차콜 펄",
            "hex": "#55575b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-타이탄 차콜 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-577",
            "name": "에코트로닉 그레이 펄",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-에코트로닉 그레이 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-580",
            "name": "클래지 블루 펄",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-클래지 블루 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피"
            ]
          },
          {
            "id": "paint-579",
            "name": "크리미 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-크리미 화이트 펄.webp?v=20261126-palisade-01",
            "surcharge": 90000,
            "allowedConfigurations": [
              "2.5 HEV 9인승|익스클루시브",
              "2.5 HEV 9인승|H-Pick",
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승|하이루프",
              "2.5 HEV 9인승 AWD|익스클루시브",
              "2.5 HEV 9인승 AWD|H-Pick",
              "2.5 HEV 9인승 AWD|캘리그래피",
              "2.5 HEV 9인승 AWD|하이루프"
            ],
            "allowedTrims": [
              "익스클루시브",
              "H-Pick",
              "캘리그래피",
              "하이루프"
            ]
          },
          {
            "id": "paint-574",
            "name": "로버스트 에메랄드 펄",
            "hex": "#355c4b",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/팰리세이드-로버스트 에메랄드 펄.webp?v=20261126-palisade-01",
            "allowedConfigurations": [
              "2.5 HEV 9인승|캘리그래피",
              "2.5 HEV 9인승 AWD|캘리그래피"
            ],
            "allowedTrims": [
              "캘리그래피"
            ]
          }
        ]
      },
      {
        "name": "포터2",
        "detailModels": [
          {
            "name": "2.5 LPG 슈퍼캡",
            "trims": [
              "초장축 스마트 M/T",
              "초장축 스마트",
              "초장축 모던 M/T",
              "초장축 모던",
              "초장축 프리미엄 M/T",
              "초장축 프리미엄"
            ]
          },
          {
            "name": "2.5 LPG 슈퍼캡 4WD",
            "trims": [
              "장축 스마트",
              "장축 모던",
              "장축 프리미엄"
            ]
          },
          {
            "name": "2.5 LPG 더블캡",
            "trims": [
              "초장축 스마트 M/T",
              "초장축 스마트",
              "초장축 모던 M/T",
              "초장축 모던",
              "초장축 프리미엄 M/T",
              "초장축 프리미엄"
            ]
          },
          {
            "name": "2.5 LPG 더블캡 4WD",
            "trims": [
              "장축 스마트",
              "장축 모던",
              "장축 프리미엄"
            ]
          },
          {
            "name": "2.5 LPG 일반캡",
            "trims": [
              "초장축 스마트 M/T",
              "초장축 스마트",
              "초장축 모던 M/T",
              "초장축 모던",
              "초장축 프리미엄 M/T",
              "초장축 프리미엄"
            ]
          },
          {
            "name": "2.5 LPG 일반캡 4WD",
            "trims": [
              "장축 스마트",
              "장축 모던",
              "장축 프리미엄"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-475",
            "name": "슬레이트 브라운",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/포터2-슬레이트 브라운.webp",
            "allowedConfigurations": [
              "2.5 LPG 슈퍼캡|초장축 스마트 M/T",
              "2.5 LPG 슈퍼캡|초장축 스마트",
              "2.5 LPG 슈퍼캡|초장축 모던 M/T",
              "2.5 LPG 슈퍼캡|초장축 모던",
              "2.5 LPG 슈퍼캡|초장축 프리미엄 M/T",
              "2.5 LPG 슈퍼캡|초장축 프리미엄",
              "2.5 LPG 슈퍼캡 4WD|장축 스마트",
              "2.5 LPG 슈퍼캡 4WD|장축 모던",
              "2.5 LPG 슈퍼캡 4WD|장축 프리미엄",
              "2.5 LPG 더블캡|초장축 스마트 M/T",
              "2.5 LPG 더블캡|초장축 스마트",
              "2.5 LPG 더블캡|초장축 모던 M/T",
              "2.5 LPG 더블캡|초장축 모던",
              "2.5 LPG 더블캡|초장축 프리미엄 M/T",
              "2.5 LPG 더블캡|초장축 프리미엄",
              "2.5 LPG 더블캡 4WD|장축 스마트",
              "2.5 LPG 더블캡 4WD|장축 모던",
              "2.5 LPG 더블캡 4WD|장축 프리미엄",
              "2.5 LPG 일반캡|초장축 스마트 M/T",
              "2.5 LPG 일반캡|초장축 스마트",
              "2.5 LPG 일반캡|초장축 모던 M/T",
              "2.5 LPG 일반캡|초장축 모던",
              "2.5 LPG 일반캡|초장축 프리미엄 M/T",
              "2.5 LPG 일반캡|초장축 프리미엄",
              "2.5 LPG 일반캡 4WD|장축 스마트",
              "2.5 LPG 일반캡 4WD|장축 모던",
              "2.5 LPG 일반캡 4WD|장축 프리미엄"
            ],
            "allowedTrims": [
              "초장축 스마트 M/T",
              "초장축 스마트",
              "초장축 모던 M/T",
              "초장축 모던",
              "초장축 프리미엄 M/T",
              "초장축 프리미엄",
              "장축 스마트",
              "장축 모던",
              "장축 프리미엄"
            ]
          },
          {
            "id": "paint-476",
            "name": "오닉스 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/포터2-오닉스 블루.webp",
            "allowedConfigurations": [
              "2.5 LPG 슈퍼캡|초장축 스마트 M/T",
              "2.5 LPG 슈퍼캡|초장축 스마트",
              "2.5 LPG 슈퍼캡|초장축 모던 M/T",
              "2.5 LPG 슈퍼캡|초장축 모던",
              "2.5 LPG 슈퍼캡|초장축 프리미엄 M/T",
              "2.5 LPG 슈퍼캡|초장축 프리미엄",
              "2.5 LPG 슈퍼캡 4WD|장축 스마트",
              "2.5 LPG 슈퍼캡 4WD|장축 모던",
              "2.5 LPG 슈퍼캡 4WD|장축 프리미엄",
              "2.5 LPG 더블캡|초장축 스마트 M/T",
              "2.5 LPG 더블캡|초장축 스마트",
              "2.5 LPG 더블캡|초장축 모던 M/T",
              "2.5 LPG 더블캡|초장축 모던",
              "2.5 LPG 더블캡|초장축 프리미엄 M/T",
              "2.5 LPG 더블캡|초장축 프리미엄",
              "2.5 LPG 더블캡 4WD|장축 스마트",
              "2.5 LPG 더블캡 4WD|장축 모던",
              "2.5 LPG 더블캡 4WD|장축 프리미엄",
              "2.5 LPG 일반캡|초장축 스마트 M/T",
              "2.5 LPG 일반캡|초장축 스마트",
              "2.5 LPG 일반캡|초장축 모던 M/T",
              "2.5 LPG 일반캡|초장축 모던",
              "2.5 LPG 일반캡|초장축 프리미엄 M/T",
              "2.5 LPG 일반캡|초장축 프리미엄",
              "2.5 LPG 일반캡 4WD|장축 스마트",
              "2.5 LPG 일반캡 4WD|장축 모던",
              "2.5 LPG 일반캡 4WD|장축 프리미엄"
            ],
            "allowedTrims": [
              "초장축 스마트 M/T",
              "초장축 스마트",
              "초장축 모던 M/T",
              "초장축 모던",
              "초장축 프리미엄 M/T",
              "초장축 프리미엄",
              "장축 스마트",
              "장축 모던",
              "장축 프리미엄"
            ]
          },
          {
            "id": "paint-477",
            "name": "크리미 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/포터2-크리미 화이트.webp",
            "allowedConfigurations": [
              "2.5 LPG 슈퍼캡|초장축 스마트 M/T",
              "2.5 LPG 슈퍼캡|초장축 스마트",
              "2.5 LPG 슈퍼캡|초장축 모던 M/T",
              "2.5 LPG 슈퍼캡|초장축 모던",
              "2.5 LPG 슈퍼캡|초장축 프리미엄 M/T",
              "2.5 LPG 슈퍼캡|초장축 프리미엄",
              "2.5 LPG 슈퍼캡 4WD|장축 스마트",
              "2.5 LPG 슈퍼캡 4WD|장축 모던",
              "2.5 LPG 슈퍼캡 4WD|장축 프리미엄",
              "2.5 LPG 더블캡|초장축 스마트 M/T",
              "2.5 LPG 더블캡|초장축 스마트",
              "2.5 LPG 더블캡|초장축 모던 M/T",
              "2.5 LPG 더블캡|초장축 모던",
              "2.5 LPG 더블캡|초장축 프리미엄 M/T",
              "2.5 LPG 더블캡|초장축 프리미엄",
              "2.5 LPG 더블캡 4WD|장축 스마트",
              "2.5 LPG 더블캡 4WD|장축 모던",
              "2.5 LPG 더블캡 4WD|장축 프리미엄",
              "2.5 LPG 일반캡|초장축 스마트 M/T",
              "2.5 LPG 일반캡|초장축 스마트",
              "2.5 LPG 일반캡|초장축 모던 M/T",
              "2.5 LPG 일반캡|초장축 모던",
              "2.5 LPG 일반캡|초장축 프리미엄 M/T",
              "2.5 LPG 일반캡|초장축 프리미엄",
              "2.5 LPG 일반캡 4WD|장축 스마트",
              "2.5 LPG 일반캡 4WD|장축 모던",
              "2.5 LPG 일반캡 4WD|장축 프리미엄"
            ],
            "allowedTrims": [
              "초장축 스마트 M/T",
              "초장축 스마트",
              "초장축 모던 M/T",
              "초장축 모던",
              "초장축 프리미엄 M/T",
              "초장축 프리미엄",
              "장축 스마트",
              "장축 모던",
              "장축 프리미엄"
            ]
          }
        ]
      },
      {
        "name": "포터2 일렉트릭",
        "detailModels": [
          {
            "name": "180Ah 슈퍼캡",
            "trims": [
              "초장축 스마트 스페셜",
              "초장축 프리미엄 스페셜"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-472",
            "name": "슬레이트 브라운",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/포터2 ev-슬레이트 브라운.webp",
            "allowedConfigurations": [
              "180Ah 슈퍼캡|초장축 스마트 스페셜",
              "180Ah 슈퍼캡|초장축 프리미엄 스페셜"
            ],
            "allowedTrims": [
              "초장축 스마트 스페셜",
              "초장축 프리미엄 스페셜"
            ]
          },
          {
            "id": "paint-473",
            "name": "오닉스 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/포터2 ev-오닉스 블루.webp",
            "allowedConfigurations": [
              "180Ah 슈퍼캡|초장축 스마트 스페셜",
              "180Ah 슈퍼캡|초장축 프리미엄 스페셜"
            ],
            "allowedTrims": [
              "초장축 스마트 스페셜",
              "초장축 프리미엄 스페셜"
            ]
          },
          {
            "id": "paint-474",
            "name": "크리미 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/현대/포터2 ev-크리미 화이트.webp",
            "allowedConfigurations": [
              "180Ah 슈퍼캡|초장축 스마트 스페셜",
              "180Ah 슈퍼캡|초장축 프리미엄 스페셜"
            ],
            "allowedTrims": [
              "초장축 스마트 스페셜",
              "초장축 프리미엄 스페셜"
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "제네시스",
    "short": "GENESIS",
    "market": "domestic",
    "ownBackground": false,
    "cars": [
      {
        "name": "GV90",
        "detailModels": [
          {
            "name": "EV 123.5kWh",
            "trims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-601",
            "name": "우유니 화이트",
            "hex": "#e6e8ea",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-우유니 화이트.webp",
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-598",
            "name": "세빌 실버",
            "hex": "#70706e",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-세빌 실버.webp",
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-592",
            "name": "마칼루 그레이",
            "hex": "#343434",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-마칼루 그레이.webp",
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-597",
            "name": "비크 블랙",
            "hex": "#292929",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-비크 블랙.webp",
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-604",
            "name": "카프리 블루",
            "hex": "#313b51",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-카프리 블루.webp",
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-603",
            "name": "카디프 그린",
            "hex": "#34403c",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-카디프 그린.webp",
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-606",
            "name": "타우포 그레이",
            "hex": "#64666a",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-타우포 그레이.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-595",
            "name": "바에나 그린",
            "hex": "#31432f",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-바에나 그린.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-599",
            "name": "세이셸 베이지",
            "hex": "#dbd6ca",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-세이셸 베이지.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-602",
            "name": "자이푸르 로즈",
            "hex": "#66625f",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-자이푸르 로즈.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-600",
            "name": "소노란 네이비",
            "hex": "#303236",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-소노란 네이비.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-596",
            "name": "벨라 버건디",
            "hex": "#5d2e34",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-벨라 버건디.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-605",
            "name": "코모 블루",
            "hex": "#79809a",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-코모 블루.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-593",
            "name": "마테호른 화이트",
            "hex": "#d2d5d4",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-마테호른 화이트.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-594",
            "name": "모나쉬 실버",
            "hex": "#a4a4a4",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-모나쉬 실버.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          },
          {
            "id": "paint-591",
            "name": "마칼루 그레이 매트",
            "hex": "#515355",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV90-마칼루 그레이 매트.webp",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "EV 123.5kWh|기본모델(7인승)",
              "EV 123.5kWh|기본모델(6인승)"
            ],
            "allowedTrims": [
              "기본모델(7인승)",
              "기본모델(6인승)"
            ]
          }
        ]
      },
      {
        "name": "G70",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "2.5 가솔린 터보 AWD",
            "trims": [
              "기본모델"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-322",
            "name": "우유니 화이트",
            "hex": "#F5F5F5",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-우유니 화이트.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-321",
            "name": "세빌 실버",
            "hex": "#767676",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-세빌 실버.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-320",
            "name": "비크 블랙",
            "hex": "#0D0D0D",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-비크 블랙.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-324",
            "name": "태즈먼 블루",
            "hex": "#102D41",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-태즈먼 블루.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-317",
            "name": "마칼루 그레이",
            "hex": "#23282E",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-마칼루 그레이.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-323",
            "name": "카프리 블루",
            "hex": "#102142",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-카프리 블루.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-319",
            "name": "본드 실버",
            "hex": "#929191",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-본드 실버.webp",
            "surcharge": 690000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-316",
            "name": "마칼루 그레이 매트",
            "hex": "#2A2F36",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G70-마칼루 그레이 매트.webp",
            "surcharge": 690000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "G80",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "2.5 가솔린 터보 AWD",
            "trims": [
              "기본모델",
              "Black"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-339",
            "name": "우유니 화이트",
            "hex": "#F5F5F5",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-우유니 화이트.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-338",
            "name": "세빌 실버",
            "hex": "#767676",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-세빌 실버.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-334",
            "name": "마칼루 그레이",
            "hex": "#23282E",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-마칼루 그레이.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-336",
            "name": "비크 블랙",
            "hex": "#0D0D0D",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-비크 블랙.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델",
              "2.5 가솔린 터보 AWD|Black"
            ],
            "allowedTrims": [
              "기본모델",
              "Black"
            ]
          },
          {
            "id": "paint-340",
            "name": "태즈먼 블루",
            "hex": "#102D41",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-태즈먼 블루.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-337",
            "name": "세레스 블루",
            "hex": "#36424F",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-세레스 블루.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-333",
            "name": "마칼루 그레이 매트",
            "hex": "#2A2F36",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80-마칼루 그레이 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "일렉트리파이드 G80",
        "detailModels": [
          {
            "name": "EV 94.5kWh",
            "trims": [
              "기본모델"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-330",
            "name": "우유니 화이트",
            "hex": "#F5F5F5",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-우유니 화이트.webp",
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-329",
            "name": "세빌 실버",
            "hex": "#767676",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-세빌 실버.webp",
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-326",
            "name": "마칼루 그레이",
            "hex": "#23282E",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-마칼루 그레이.webp",
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-328",
            "name": "비크 블랙",
            "hex": "#0D0D0D",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-비크 블랙.webp",
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-332",
            "name": "태즈먼 블루",
            "hex": "#102D41",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-태즈먼 블루.webp",
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-331",
            "name": "카프리 블루",
            "hex": "#102343",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-카프리 블루.webp",
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-325",
            "name": "마칼루 그레이 매트",
            "hex": "#2A2F36",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-마칼루 그레이 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-327",
            "name": "마티라 블루",
            "hex": "#10435C",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G80 EV-마티라 블루.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "EV 94.5kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "G90",
        "detailModels": [
          {
            "name": "3.5 가솔린 터보",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "3.5 가솔린 터보 AWD",
            "trims": [
              "기본모델",
              "Black"
            ]
          },
          {
            "name": "3.5 가솔린 터보 MHEV",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "3.5 가솔린 터보 MHEV AWD",
            "trims": [
              "기본모델",
              "Black"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-346",
            "name": "우유니 화이트",
            "hex": "#F3F3F3",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-우유니 화이트.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-345",
            "name": "세빌 실버",
            "hex": "#7C7C7C",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-세빌 실버.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-343",
            "name": "마칼루 그레이",
            "hex": "#2C3036",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-마칼루 그레이.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-344",
            "name": "비크 블랙",
            "hex": "#1F1F1F",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-비크 블랙.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 AWD|Black",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델",
              "3.5 가솔린 터보 MHEV AWD|Black"
            ],
            "allowedTrims": [
              "기본모델",
              "Black"
            ]
          },
          {
            "id": "paint-341",
            "name": "마우이 블랙",
            "hex": "#172023",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-마우이 블랙.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-347",
            "name": "카프리 블루",
            "hex": "#102445",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-카프리 블루.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-348",
            "name": "태즈먼 블루",
            "hex": "#102D41",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-태즈먼 블루.webp",
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-342",
            "name": "마칼루 그레이 매트",
            "hex": "#292F36",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/G90-마칼루 그레이 매트.webp",
            "surcharge": 800000,
            "allowedConfigurations": [
              "3.5 가솔린 터보|기본모델",
              "3.5 가솔린 터보 AWD|기본모델",
              "3.5 가솔린 터보 MHEV|기본모델",
              "3.5 가솔린 터보 MHEV AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "GV60",
        "detailModels": [
          {
            "name": "스탠다드",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "스탠다드 AWD",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "퍼포먼스 AWD",
            "trims": [
              "기본모델"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-355",
            "name": "우유니 화이트",
            "hex": "#f3f3f3",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-우유니 화이트.webp",
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-354",
            "name": "세빌 실버",
            "hex": "#737373",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-세빌 실버.webp",
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-350",
            "name": "마칼루 그레이",
            "hex": "#2d3138",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-마칼루 그레이.webp",
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-581",
            "name": "비크 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-마칼루 그레이.webp",
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-353",
            "name": "세레스 블루",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-세레스 블루.webp",
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-356",
            "name": "트롬소 그린",
            "hex": "#144252",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-트롬소 그린.webp",
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-351",
            "name": "마테호른 화이트",
            "hex": "#f2f2f2",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-마테호른 화이트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-349",
            "name": "마칼루 그레이 매트",
            "hex": "#2c3139",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-마칼루 그레이 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-352",
            "name": "세레스 블루 매트",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV60 EV-세레스 블루 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "스탠다드|기본모델",
              "스탠다드 AWD|기본모델",
              "퍼포먼스 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "GV70",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "2.5 가솔린 터보 AWD",
            "trims": [
              "기본모델"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-373",
            "name": "우유니 화이트",
            "hex": "#f3f3f3",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-우유니 화이트.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-372",
            "name": "세빌 실버",
            "hex": "#737373",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-세빌 실버.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-367",
            "name": "마칼루 그레이",
            "hex": "#2d3138",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-마칼루 그레이.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-370",
            "name": "비크 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-비크 블랙.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-374",
            "name": "트롬소 그린",
            "hex": "#144252",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-트롬소 그린.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-371",
            "name": "세레스 블루",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-세레스 블루.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-369",
            "name": "베링 블루",
            "hex": "#5c656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-베링 블루.webp",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-368",
            "name": "마테호른 화이트",
            "hex": "#f2f2f2",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-마테호른 화이트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-366",
            "name": "마칼루 그레이 매트",
            "hex": "#2c3139",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70-마칼루 그레이 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "일렉트리파이드 GV70",
        "detailModels": [
          {
            "name": "EV 84kWh",
            "trims": [
              "기본모델"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-364",
            "name": "우유니 화이트",
            "hex": "#f3f3f3",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-우유니 화이트.webp",
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-363",
            "name": "세빌 실버",
            "hex": "#737373",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-세빌 실버.webp",
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-358",
            "name": "마칼루 그레이",
            "hex": "#2d3138",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-마칼루 그레이.webp",
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-360",
            "name": "비크 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-비크 블랙.webp",
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-362",
            "name": "세레스 블루",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-세레스 블루.webp",
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-365",
            "name": "트롬소 그린",
            "hex": "#144252",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-트롬소 그린.webp",
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-359",
            "name": "마테호른 화이트",
            "hex": "#f2f2f2",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-마테호른 화이트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-357",
            "name": "마칼루 그레이 매트",
            "hex": "#2c3139",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-마칼루 그레이 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-361",
            "name": "세레스 블루 매트",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV70 EV-세레스 블루 매트.webp",
            "surcharge": 700000,
            "allowedConfigurations": [
              "EV 84kWh|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      },
      {
        "name": "GV80",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보",
            "trims": [
              "기본모델"
            ]
          },
          {
            "name": "2.5 가솔린 터보 AWD",
            "trims": [
              "기본모델",
              "Black"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-383",
            "name": "우유니 화이트",
            "hex": "#f3f3f3",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-우유니 화이트.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-382",
            "name": "세빌 실버",
            "hex": "#737373",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-세빌 실버.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-376",
            "name": "마칼루 그레이",
            "hex": "#2d3138",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-마칼루 그레이.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-379",
            "name": "비크 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-비크 블랙.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델",
              "2.5 가솔린 터보 AWD|Black"
            ],
            "allowedTrims": [
              "기본모델",
              "Black"
            ]
          },
          {
            "id": "paint-381",
            "name": "세레스 블루",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-세레스 블루.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-622",
            "name": "트롬소 그린",
            "hex": "#40524c",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-트롬소 그린.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-378",
            "name": "베링 블루",
            "hex": "#5c656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-베링 블루.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-623",
            "name": "카디프 그린",
            "hex": "#414c45",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-카디프 그린.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-624",
            "name": "세이셸 베이지",
            "hex": "#bdb4a1",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-세이셸 베이지.webp?v=20261126-gv80-01",
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-377",
            "name": "마테호른 화이트",
            "hex": "#f2f2f2",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-마테호른 화이트.webp?v=20261126-gv80-01",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-375",
            "name": "마칼루 그레이 매트",
            "hex": "#2c3139",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-마칼루 그레이 매트.webp?v=20261126-gv80-01",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-380",
            "name": "세레스 블루 매트",
            "hex": "#283442",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-세레스 블루 매트.webp?v=20261126-gv80-01",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          },
          {
            "id": "paint-625",
            "name": "브런즈윅 그린",
            "hex": "#35463e",
            "border": "#cfd5dc",
            "image": "images/vehicles/제네시스/GV80-브런즈윅 그린.webp?v=20261126-gv80-02",
            "surcharge": 1000000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|기본모델",
              "2.5 가솔린 터보 AWD|기본모델"
            ],
            "allowedTrims": [
              "기본모델"
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "기아",
    "short": "KIA",
    "market": "domestic",
    "ownBackground": false,
    "cars": [
      {
        "name": "EV3",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range 4WD",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-82",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-84",
            "name": "아이보리 실버",
            "hex": "#a9a59f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-아이보리 실버.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-83",
            "name": "아이보리 매트 실버",
            "hex": "#a9a59f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-아이보리 매트 실버.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-86",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-81",
            "name": "셰일 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-셰일 그레이.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-85",
            "name": "어벤쳐린 그린",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-어벤쳐린 그린.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-87",
            "name": "프로스트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev3-프로스트 블루.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ]
      },
      {
        "name": "EV4",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range 4WD",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-91",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-93",
            "name": "아이보리 실버",
            "hex": "#c6c5bc",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-아이보리 실버.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-90",
            "name": "셰일 그레이",
            "hex": "#474747",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-셰일 그레이.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-94",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-89",
            "name": "모닝 헤이즈",
            "hex": "#788b87",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-모닝 헤이즈.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-88",
            "name": "마그마 레드",
            "hex": "#2e1216",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-마그마 레드.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-92",
            "name": "아이보리 매트 실버",
            "hex": "#c6c5bc",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev4-아이보리 매트 실버.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ]
      },
      {
        "name": "EV5",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range 4WD",
            "trims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-98",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-100",
            "name": "아이스버그 그린",
            "hex": "#7c8e92",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-아이스버그 그린.webp",
            "allowedConfigurations": [
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-103",
            "name": "프로스트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-프로스트 블루.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-96",
            "name": "다크 오션 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-다크 오션 블루.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-99",
            "name": "아이보리 실버",
            "hex": "#b4b1a9",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-아이보리 실버.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-97",
            "name": "마그마 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-마그마 레드.webp",
            "allowedConfigurations": [
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-95",
            "name": "그래비티 그레이",
            "hex": "#535353",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-그래비티 그레이.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-102",
            "name": "퓨전 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-퓨전 블랙.webp",
            "allowedConfigurations": [
              "Standard|에어",
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-101",
            "name": "아이스버그 매트 그린",
            "hex": "#7c8e92",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev5-아이스버그 매트 그린.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Standard|어스",
              "Standard|GT-Line",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "어스",
              "GT-Line"
            ]
          }
        ]
      },
      {
        "name": "EV6",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "라이트",
              "에어",
              "어스"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "name": "Long Range 4WD",
            "trims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-107",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-109",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-111",
            "name": "인터스텔라 그레이",
            "hex": "#606263",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-인터스텔라 그레이.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-105",
            "name": "런웨이 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-런웨이 레드.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range|GT-Line",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-106",
            "name": "문스케이프 매트 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-문스케이프 매트 그레이.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-110",
            "name": "요트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-요트 블루.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-108",
            "name": "아이보리 매트 실버",
            "hex": "#b4b4b4",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev6-아이보리 매트 실버.webp",
            "surcharge": 300000,
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스"
            ]
          }
        ]
      },
      {
        "name": "EV9",
        "detailModels": [
          {
            "name": "Standard",
            "trims": [
              "라이트",
              "에어",
              "어스"
            ]
          },
          {
            "name": "Long Range",
            "trims": [
              "라이트",
              "에어",
              "어스"
            ]
          },
          {
            "name": "Long Range 4WD",
            "trims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-112",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-스노우 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-114",
            "name": "아이스버그 그린",
            "hex": "#7c9191",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-아이스버그 그린.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-116",
            "name": "오션 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-오션 블루.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-113",
            "name": "아이보리 매트 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-아이보리 매트 실버.webp",
            "surcharge": 490000,
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-118",
            "name": "페블 그레이",
            "hex": "#91999f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-페블 그레이.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-117",
            "name": "판테라 메탈",
            "hex": "#45494e",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-판테라 메탈.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          },
          {
            "id": "paint-115",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/ev9-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "Standard|라이트",
              "Standard|에어",
              "Standard|어스",
              "Long Range|라이트",
              "Long Range|에어",
              "Long Range|어스",
              "Long Range 4WD|라이트",
              "Long Range 4WD|에어",
              "Long Range 4WD|어스",
              "Long Range 4WD|GT-Line"
            ],
            "allowedTrims": [
              "라이트",
              "에어",
              "어스",
              "GT-Line"
            ]
          }
        ]
      },
      {
        "name": "K5",
        "detailModels": [
          {
            "name": "2.0 가솔린",
            "trims": [
              "스마트 셀렉션",
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-119",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "2.0 가솔린|스마트 셀렉션",
              "2.0 가솔린|프레스티지",
              "2.0 가솔린|베스트 셀렉션",
              "2.0 가솔린|노블레스",
              "2.0 가솔린|시그니처"
            ],
            "allowedTrims": [
              "스마트 셀렉션",
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-121",
            "name": "울프 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-울프 그레이.webp",
            "allowedConfigurations": [
              "2.0 가솔린|스마트 셀렉션",
              "2.0 가솔린|프레스티지",
              "2.0 가솔린|베스트 셀렉션",
              "2.0 가솔린|노블레스",
              "2.0 가솔린|시그니처"
            ],
            "allowedTrims": [
              "스마트 셀렉션",
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-122",
            "name": "인터스텔라 그레이",
            "hex": "#2a2e32",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-인터스텔라 그레이.webp",
            "allowedConfigurations": [
              "2.0 가솔린|스마트 셀렉션",
              "2.0 가솔린|프레스티지",
              "2.0 가솔린|베스트 셀렉션",
              "2.0 가솔린|노블레스",
              "2.0 가솔린|시그니처"
            ],
            "allowedTrims": [
              "스마트 셀렉션",
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-120",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "2.0 가솔린|스마트 셀렉션",
              "2.0 가솔린|프레스티지",
              "2.0 가솔린|베스트 셀렉션",
              "2.0 가솔린|노블레스",
              "2.0 가솔린|시그니처"
            ],
            "allowedTrims": [
              "스마트 셀렉션",
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          }
        ]
      },
      {
        "name": "K5 하이브리드",
        "detailModels": [
          {
            "name": "2.0 HEV",
            "trims": [
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-478",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "2.0 HEV|프레스티지",
              "2.0 HEV|베스트 셀렉션",
              "2.0 HEV|노블레스",
              "2.0 HEV|시그니처"
            ],
            "allowedTrims": [
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-480",
            "name": "울프 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-울프 그레이.webp",
            "allowedConfigurations": [
              "2.0 HEV|프레스티지",
              "2.0 HEV|베스트 셀렉션",
              "2.0 HEV|노블레스",
              "2.0 HEV|시그니처"
            ],
            "allowedTrims": [
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-481",
            "name": "인터스텔라 그레이",
            "hex": "#2a2e32",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-인터스텔라 그레이.webp",
            "allowedConfigurations": [
              "2.0 HEV|프레스티지",
              "2.0 HEV|베스트 셀렉션",
              "2.0 HEV|노블레스",
              "2.0 HEV|시그니처"
            ],
            "allowedTrims": [
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-479",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k5-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "2.0 HEV|프레스티지",
              "2.0 HEV|베스트 셀렉션",
              "2.0 HEV|노블레스",
              "2.0 HEV|시그니처"
            ],
            "allowedTrims": [
              "프레스티지",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          }
        ]
      },
      {
        "name": "K8",
        "detailModels": [
          {
            "name": "2.5 가솔린",
            "trims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처",
              "시그니처 블랙"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-125",
            "name": "스노우 화이트 펄",
            "hex": "#d6d6d6",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "2.5 가솔린|노블레스 라이트",
              "2.5 가솔린|베스트 셀렉션",
              "2.5 가솔린|노블레스",
              "2.5 가솔린|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-126",
            "name": "아이보리 실버",
            "hex": "#b1b2ad",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-아이보리 실버.webp",
            "allowedConfigurations": [
              "2.5 가솔린|노블레스 라이트",
              "2.5 가솔린|베스트 셀렉션",
              "2.5 가솔린|노블레스",
              "2.5 가솔린|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-123",
            "name": "문스케이프 매트 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-문스케이프 매트 그레이.webp",
            "surcharge": 400000,
            "allowedConfigurations": [
              "2.5 가솔린|노블레스 라이트",
              "2.5 가솔린|베스트 셀렉션",
              "2.5 가솔린|노블레스",
              "2.5 가솔린|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-124",
            "name": "선셋 베이지",
            "hex": "#b8a88f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-선셋 베이지.webp",
            "allowedConfigurations": [
              "2.5 가솔린|노블레스 라이트",
              "2.5 가솔린|베스트 셀렉션",
              "2.5 가솔린|노블레스",
              "2.5 가솔린|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-482",
            "name": "인터스텔라 그레이",
            "hex": "#1e2328",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-인터스텔라 그레이.webp",
            "allowedConfigurations": [
              "2.5 가솔린|노블레스 라이트",
              "2.5 가솔린|베스트 셀렉션",
              "2.5 가솔린|노블레스",
              "2.5 가솔린|시그니처",
              "2.5 가솔린|시그니처 블랙"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처",
              "시그니처 블랙"
            ]
          },
          {
            "id": "paint-127",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "2.5 가솔린|노블레스 라이트",
              "2.5 가솔린|베스트 셀렉션",
              "2.5 가솔린|노블레스",
              "2.5 가솔린|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          }
        ]
      },
      {
        "name": "K8 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처",
              "시그니처 블랙"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-485",
            "name": "스노우 화이트 펄",
            "hex": "#d6d6d6",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV|노블레스 라이트",
              "1.6 HEV|베스트 셀렉션",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-486",
            "name": "아이보리 실버",
            "hex": "#b1b2ad",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-아이보리 실버.webp",
            "allowedConfigurations": [
              "1.6 HEV|노블레스 라이트",
              "1.6 HEV|베스트 셀렉션",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-483",
            "name": "문스케이프 매트 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-문스케이프 매트 그레이.webp",
            "surcharge": 400000,
            "allowedConfigurations": [
              "1.6 HEV|노블레스 라이트",
              "1.6 HEV|베스트 셀렉션",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-484",
            "name": "선셋 베이지",
            "hex": "#b8a88f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-선셋 베이지.webp",
            "allowedConfigurations": [
              "1.6 HEV|노블레스 라이트",
              "1.6 HEV|베스트 셀렉션",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          },
          {
            "id": "paint-488",
            "name": "인터스텔라 그레이",
            "hex": "#1e2328",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-인터스텔라 그레이.webp",
            "allowedConfigurations": [
              "1.6 HEV|노블레스 라이트",
              "1.6 HEV|베스트 셀렉션",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|시그니처 블랙"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처",
              "시그니처 블랙"
            ]
          },
          {
            "id": "paint-487",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k8-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "1.6 HEV|노블레스 라이트",
              "1.6 HEV|베스트 셀렉션",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "노블레스 라이트",
              "베스트 셀렉션",
              "노블레스",
              "시그니처"
            ]
          }
        ]
      },
      {
        "name": "K9",
        "detailModels": [
          {
            "name": "3.8 가솔린",
            "trims": [
              "플래티넘"
            ]
          },
          {
            "name": "3.8 가솔린 AWD",
            "trims": [
              "플래티넘",
              "플래티넘+베스트셀렉션1",
              "마스터즈",
              "마스터즈 베스트셀렉션2"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-130",
            "name": "스노우 화이트 펄",
            "hex": "#f5f5f5",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k9-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "3.8 가솔린|플래티넘",
              "3.8 가솔린 AWD|플래티넘",
              "3.8 가솔린 AWD|플래티넘+베스트셀렉션1",
              "3.8 가솔린 AWD|마스터즈",
              "3.8 가솔린 AWD|마스터즈 베스트셀렉션2"
            ],
            "allowedTrims": [
              "플래티넘",
              "플래티넘+베스트셀렉션1",
              "마스터즈",
              "마스터즈 베스트셀렉션2"
            ]
          },
          {
            "id": "paint-133",
            "name": "페블 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k9-페블 그레이.webp",
            "allowedConfigurations": [
              "3.8 가솔린|플래티넘",
              "3.8 가솔린 AWD|플래티넘",
              "3.8 가솔린 AWD|플래티넘+베스트셀렉션1",
              "3.8 가솔린 AWD|마스터즈",
              "3.8 가솔린 AWD|마스터즈 베스트셀렉션2"
            ],
            "allowedTrims": [
              "플래티넘",
              "플래티넘+베스트셀렉션1",
              "마스터즈",
              "마스터즈 베스트셀렉션2"
            ]
          },
          {
            "id": "paint-132",
            "name": "판테라 메탈",
            "hex": "#2f3432",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k9-판테라 메탈.webp",
            "allowedConfigurations": [
              "3.8 가솔린|플래티넘",
              "3.8 가솔린 AWD|플래티넘",
              "3.8 가솔린 AWD|플래티넘+베스트셀렉션1",
              "3.8 가솔린 AWD|마스터즈",
              "3.8 가솔린 AWD|마스터즈 베스트셀렉션2"
            ],
            "allowedTrims": [
              "플래티넘",
              "플래티넘+베스트셀렉션1",
              "마스터즈",
              "마스터즈 베스트셀렉션2"
            ]
          },
          {
            "id": "paint-129",
            "name": "딥 크로마 블루",
            "hex": "#192334",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k9-딥 크로마 블루.webp",
            "allowedConfigurations": [
              "3.8 가솔린|플래티넘",
              "3.8 가솔린 AWD|플래티넘",
              "3.8 가솔린 AWD|플래티넘+베스트셀렉션1",
              "3.8 가솔린 AWD|마스터즈",
              "3.8 가솔린 AWD|마스터즈 베스트셀렉션2"
            ],
            "allowedTrims": [
              "플래티넘",
              "플래티넘+베스트셀렉션1",
              "마스터즈",
              "마스터즈 베스트셀렉션2"
            ]
          },
          {
            "id": "paint-131",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/k9-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "3.8 가솔린|플래티넘",
              "3.8 가솔린 AWD|플래티넘",
              "3.8 가솔린 AWD|플래티넘+베스트셀렉션1",
              "3.8 가솔린 AWD|마스터즈",
              "3.8 가솔린 AWD|마스터즈 베스트셀렉션2"
            ],
            "allowedTrims": [
              "플래티넘",
              "플래티넘+베스트셀렉션1",
              "마스터즈",
              "마스터즈 베스트셀렉션2"
            ]
          }
        ]
      },
      {
        "name": "PV5 카고",
        "detailModels": [
          {
            "name": "카고 컴팩트",
            "trims": [
              "컴팩트 스탠다드 3DR"
            ]
          },
          {
            "name": "카고 롱",
            "trims": [
              "롱 스탠다드 3DR",
              "롱 롱레인지 3DR"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-135",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/PV5 카고-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "카고 컴팩트|컴팩트 스탠다드 3DR",
              "카고 롱|롱 스탠다드 3DR",
              "카고 롱|롱 롱레인지 3DR"
            ],
            "allowedTrims": [
              "컴팩트 스탠다드 3DR",
              "롱 스탠다드 3DR",
              "롱 롱레인지 3DR"
            ],
            "imageNote": "카고 롱 기준 대표 이미지입니다. 컴팩트는 차체 길이가 다릅니다."
          },
          {
            "id": "paint-134",
            "name": "스틸 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/PV5 카고-스틸 그레이.webp",
            "allowedConfigurations": [
              "카고 컴팩트|컴팩트 스탠다드 3DR",
              "카고 롱|롱 스탠다드 3DR",
              "카고 롱|롱 롱레인지 3DR"
            ],
            "allowedTrims": [
              "컴팩트 스탠다드 3DR",
              "롱 스탠다드 3DR",
              "롱 롱레인지 3DR"
            ],
            "imageNote": "카고 롱 기준 대표 이미지입니다. 컴팩트는 차체 길이가 다릅니다."
          },
          {
            "id": "paint-136",
            "name": "클리어 화이트",
            "hex": "#d3d3d3",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/PV5 카고-클리어 화이트.webp",
            "allowedConfigurations": [
              "카고 컴팩트|컴팩트 스탠다드 3DR",
              "카고 롱|롱 스탠다드 3DR",
              "카고 롱|롱 롱레인지 3DR"
            ],
            "allowedTrims": [
              "컴팩트 스탠다드 3DR",
              "롱 스탠다드 3DR",
              "롱 롱레인지 3DR"
            ],
            "imageNote": "카고 롱 기준 대표 이미지입니다. 컴팩트는 차체 길이가 다릅니다."
          }
        ]
      },
      {
        "name": "니로 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "트렌디",
              "프레스티지",
              "시그니처"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-137",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-스노우 화이트 펄.webp?v=9e06d2f36795",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처"
            ]
          },
          {
            "id": "paint-niro-hybrid-ivory-silver",
            "name": "아이보리 실버",
            "hex": "#bfc0b8",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-아이보리 실버.webp?v=a2a8918c0e9d",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "프레스티지",
              "시그니처"
            ]
          },
          {
            "id": "paint-138",
            "name": "스틸 그레이",
            "hex": "#494b4d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-스틸 그레이.webp?v=04b93ccfd167",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처"
            ]
          },
          {
            "id": "paint-139",
            "name": "시티스케이프 그린",
            "hex": "#38504f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-시티스케이프 그린.webp?v=c44f7547591a",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처"
            ]
          },
          {
            "id": "paint-niro-hybrid-mineral-blue",
            "name": "미네랄 블루",
            "hex": "#31546c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-미네랄 블루.webp?v=79322e28f793",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "프레스티지",
              "시그니처"
            ]
          },
          {
            "id": "paint-141",
            "name": "인터스텔라 그레이",
            "hex": "#2e3032",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-인터스텔라 그레이.webp?v=e2954d2b316d",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처"
            ]
          },
          {
            "id": "paint-140",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로 하이브리드-오로라 블랙 펄.webp?v=a818f6d0d73d",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처"
            ]
          }
        ]
      },
      {
        "name": "니로 EV",
        "hidden": true,
        "detailModels": [
          {
            "name": "EV 64.8kWh",
            "trims": [
              "에어",
              "어스"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-489",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로-스노우 화이트 펄.webp",
            "surcharge": 80000,
            "allowedConfigurations": [
              "EV 64.8kWh|에어",
              "EV 64.8kWh|어스"
            ],
            "allowedTrims": [
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-490",
            "name": "스틸 그레이",
            "hex": "#494b4d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로-스틸 그레이.webp",
            "allowedConfigurations": [
              "EV 64.8kWh|에어",
              "EV 64.8kWh|어스"
            ],
            "allowedTrims": [
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-491",
            "name": "시티스케이프 그린",
            "hex": "#38504f",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로-시티스케이프 그린.webp",
            "allowedConfigurations": [
              "EV 64.8kWh|에어",
              "EV 64.8kWh|어스"
            ],
            "allowedTrims": [
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-493",
            "name": "인터스텔라 그레이",
            "hex": "#2e3032",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로-인터스텔라 그레이.webp",
            "allowedConfigurations": [
              "EV 64.8kWh|에어",
              "EV 64.8kWh|어스"
            ],
            "allowedTrims": [
              "에어",
              "어스"
            ]
          },
          {
            "id": "paint-492",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/니로-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "EV 64.8kWh|에어",
              "EV 64.8kWh|어스"
            ],
            "allowedTrims": [
              "에어",
              "어스"
            ]
          }
        ]
      },
      {
        "name": "레이",
        "detailModels": [
          {
            "name": "1.0 가솔린",
            "trims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "name": "1.0 가솔린 1인승 밴",
            "trims": [
              "트렌디",
              "프레스티지",
              "프레스티지 스페셜"
            ]
          },
          {
            "name": "1.0 가솔린 2인승 밴",
            "trims": [
              "트렌디",
              "프레스티지",
              "프레스티지 스페셜"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-147",
            "name": "클리어 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이-클리어 화이트.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|X-Line",
              "1.0 가솔린 1인승 밴|트렌디",
              "1.0 가솔린 1인승 밴|프레스티지",
              "1.0 가솔린 1인승 밴|프레스티지 스페셜",
              "1.0 가솔린 2인승 밴|트렌디",
              "1.0 가솔린 2인승 밴|프레스티지",
              "1.0 가솔린 2인승 밴|프레스티지 스페셜"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line",
              "프레스티지 스페셜"
            ]
          },
          {
            "id": "paint-142",
            "name": "밀키 베이지",
            "hex": "#a1a098",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이-밀키 베이지.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|X-Line",
              "1.0 가솔린 1인승 밴|트렌디",
              "1.0 가솔린 1인승 밴|프레스티지",
              "1.0 가솔린 1인승 밴|프레스티지 스페셜",
              "1.0 가솔린 2인승 밴|트렌디",
              "1.0 가솔린 2인승 밴|프레스티지",
              "1.0 가솔린 2인승 밴|프레스티지 스페셜"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line",
              "프레스티지 스페셜"
            ]
          },
          {
            "id": "paint-143",
            "name": "아스트로 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이-아스트로 그레이.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린 1인승 밴|트렌디",
              "1.0 가솔린 1인승 밴|프레스티지",
              "1.0 가솔린 1인승 밴|프레스티지 스페셜",
              "1.0 가솔린 2인승 밴|트렌디",
              "1.0 가솔린 2인승 밴|프레스티지",
              "1.0 가솔린 2인승 밴|프레스티지 스페셜"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "프레스티지 스페셜"
            ]
          },
          {
            "id": "paint-146",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린 1인승 밴|트렌디",
              "1.0 가솔린 1인승 밴|프레스티지",
              "1.0 가솔린 1인승 밴|프레스티지 스페셜",
              "1.0 가솔린 2인승 밴|트렌디",
              "1.0 가솔린 2인승 밴|프레스티지",
              "1.0 가솔린 2인승 밴|프레스티지 스페셜"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "프레스티지 스페셜"
            ]
          },
          {
            "id": "paint-144",
            "name": "아쿠아 민트",
            "hex": "#9bc2be",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이-아쿠아 민트.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|X-Line",
              "1.0 가솔린 1인승 밴|트렌디",
              "1.0 가솔린 1인승 밴|프레스티지",
              "1.0 가솔린 1인승 밴|프레스티지 스페셜",
              "1.0 가솔린 2인승 밴|트렌디",
              "1.0 가솔린 2인승 밴|프레스티지",
              "1.0 가솔린 2인승 밴|프레스티지 스페셜"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line",
              "프레스티지 스페셜"
            ]
          },
          {
            "id": "paint-145",
            "name": "어드벤쳐러스 그린",
            "hex": "#405253",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이-어드벤쳐러스 그린.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린 1인승 밴|트렌디",
              "1.0 가솔린 1인승 밴|프레스티지",
              "1.0 가솔린 1인승 밴|프레스티지 스페셜",
              "1.0 가솔린 2인승 밴|트렌디",
              "1.0 가솔린 2인승 밴|프레스티지",
              "1.0 가솔린 2인승 밴|프레스티지 스페셜"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "프레스티지 스페셜"
            ]
          }
        ]
      },
      {
        "name": "레이 EV",
        "detailModels": [
          {
            "name": "EV 35.2kWh",
            "trims": [
              "라이트",
              "에어"
            ]
          },
          {
            "name": "EV 35.2kWh 1인승 밴",
            "trims": [
              "라이트",
              "에어"
            ]
          },
          {
            "name": "EV 35.2kWh 2인승 밴",
            "trims": [
              "라이트",
              "에어"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-153",
            "name": "클리어 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이ev-클리어 화이트.webp",
            "allowedConfigurations": [
              "EV 35.2kWh|라이트",
              "EV 35.2kWh|에어",
              "EV 35.2kWh 1인승 밴|라이트",
              "EV 35.2kWh 1인승 밴|에어",
              "EV 35.2kWh 2인승 밴|라이트",
              "EV 35.2kWh 2인승 밴|에어"
            ],
            "allowedTrims": [
              "라이트",
              "에어"
            ]
          },
          {
            "id": "paint-149",
            "name": "아스트로 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이ev-아스트로 그레이.webp",
            "allowedConfigurations": [
              "EV 35.2kWh|라이트",
              "EV 35.2kWh|에어",
              "EV 35.2kWh 1인승 밴|라이트",
              "EV 35.2kWh 1인승 밴|에어",
              "EV 35.2kWh 2인승 밴|라이트",
              "EV 35.2kWh 2인승 밴|에어"
            ],
            "allowedTrims": [
              "라이트",
              "에어"
            ]
          },
          {
            "id": "paint-152",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이ev-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "EV 35.2kWh|라이트",
              "EV 35.2kWh|에어",
              "EV 35.2kWh 1인승 밴|라이트",
              "EV 35.2kWh 1인승 밴|에어",
              "EV 35.2kWh 2인승 밴|라이트",
              "EV 35.2kWh 2인승 밴|에어"
            ],
            "allowedTrims": [
              "라이트",
              "에어"
            ]
          },
          {
            "id": "paint-148",
            "name": "밀키 베이지",
            "hex": "#a1a098",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이ev-밀키 베이지.webp",
            "allowedConfigurations": [
              "EV 35.2kWh|라이트",
              "EV 35.2kWh|에어",
              "EV 35.2kWh 1인승 밴|라이트",
              "EV 35.2kWh 1인승 밴|에어",
              "EV 35.2kWh 2인승 밴|라이트",
              "EV 35.2kWh 2인승 밴|에어"
            ],
            "allowedTrims": [
              "라이트",
              "에어"
            ]
          },
          {
            "id": "paint-150",
            "name": "아쿠아 민트",
            "hex": "#9bc2be",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이ev-아쿠아 민트.webp",
            "allowedConfigurations": [
              "EV 35.2kWh|라이트",
              "EV 35.2kWh|에어",
              "EV 35.2kWh 1인승 밴|라이트",
              "EV 35.2kWh 1인승 밴|에어",
              "EV 35.2kWh 2인승 밴|라이트",
              "EV 35.2kWh 2인승 밴|에어"
            ],
            "allowedTrims": [
              "라이트",
              "에어"
            ]
          },
          {
            "id": "paint-151",
            "name": "어드벤쳐러스 그린",
            "hex": "#405253",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/레이ev-어드벤쳐러스 그린.webp",
            "allowedConfigurations": [
              "EV 35.2kWh|라이트",
              "EV 35.2kWh|에어",
              "EV 35.2kWh 1인승 밴|라이트",
              "EV 35.2kWh 1인승 밴|에어",
              "EV 35.2kWh 2인승 밴|라이트",
              "EV 35.2kWh 2인승 밴|에어"
            ],
            "allowedTrims": [
              "라이트",
              "에어"
            ]
          }
        ]
      },
      {
        "name": "모닝",
        "detailModels": [
          {
            "name": "1.0 가솔린",
            "trims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "name": "1.0 가솔린 밴",
            "trims": [
              "트렌디",
              "프레스티지"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-160",
            "name": "클리어 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-클리어 화이트.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "id": "paint-154",
            "name": "밀키 베이지",
            "hex": "#b6b5ac",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-밀키 베이지.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "id": "paint-158",
            "name": "어드벤쳐러스 그린",
            "hex": "#405253",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-어드벤쳐러스 그린.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "id": "paint-155",
            "name": "스파클링 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-스파클링 실버.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "id": "paint-156",
            "name": "시그널 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-시그널 레드.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "id": "paint-157",
            "name": "아스트로 그레이",
            "hex": "#686868",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-아스트로 그레이.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          },
          {
            "id": "paint-159",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/모닝-오로라 블랙 펄.webp",
            "allowedConfigurations": [
              "1.0 가솔린|트렌디",
              "1.0 가솔린|프레스티지",
              "1.0 가솔린|시그니처",
              "1.0 가솔린|GT-Line",
              "1.0 가솔린 밴|트렌디",
              "1.0 가솔린 밴|프레스티지"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "GT-Line"
            ]
          }
        ]
      },
      {
        "name": "봉고3",
        "detailModels": [
          {
            "name": "LPG 킹캡 초장축 2WD M/T",
            "engine": "LPG",
            "cab": "킹캡",
            "trims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 킹캡 초장축 2WD A/T",
            "engine": "LPG",
            "cab": "킹캡",
            "trims": [
              "L 라이트",
              "L 기본형",
              "스마트셀렉션 스마트",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 킹캡 장축 4WD M/T",
            "engine": "LPG",
            "cab": "킹캡",
            "trims": [
              "GL 라이트",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 더블캡 초장축 2WD M/T",
            "engine": "LPG",
            "cab": "더블캡",
            "trims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 더블캡 초장축 2WD A/T",
            "engine": "LPG",
            "cab": "더블캡",
            "trims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 더블캡 장축 4WD M/T",
            "engine": "LPG",
            "cab": "더블캡",
            "trims": [
              "GL 라이트",
              "GL 기본형",
              "GLS 플러스"
            ]
          },
          {
            "name": "LPG 표준캡 초장축 2WD M/T",
            "engine": "LPG",
            "cab": "표준캡",
            "trims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 표준캡 초장축 2WD A/T",
            "engine": "LPG",
            "cab": "표준캡",
            "trims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "LPG 표준캡 장축 4WD M/T",
            "engine": "LPG",
            "cab": "표준캡",
            "trims": [
              "GL 라이트",
              "GL 기본형",
              "GLS 기본형"
            ]
          },
          {
            "name": "1.2톤 LPG 킹캡 초장축 2WD A/T",
            "engine": "1.2톤 LPG",
            "cab": "1.2톤 킹캡",
            "trims": [
              "1.2톤 스마트셀렉션 스마트",
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          },
          {
            "name": "1.2톤 LPG 킹캡 초장축 2WD M/T",
            "engine": "1.2톤 LPG",
            "cab": "1.2톤 킹캡",
            "trims": [
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          },
          {
            "name": "1.2톤 LPG 표준캡 초장축 2WD M/T",
            "engine": "1.2톤 LPG",
            "cab": "1.2톤 표준캡",
            "trims": [
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          },
          {
            "name": "1.2톤 LPG 표준캡 초장축 2WD A/T",
            "engine": "1.2톤 LPG",
            "cab": "1.2톤 표준캡",
            "trims": [
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-162",
            "name": "클리어 화이트",
            "hex": "#e1e2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/봉고3-클리어 화이트.webp",
            "allowedConfigurations": [
              "LPG 킹캡 초장축 2WD M/T|L 라이트",
              "LPG 킹캡 초장축 2WD M/T|L 기본형",
              "LPG 킹캡 초장축 2WD M/T|GL 기본형",
              "LPG 킹캡 초장축 2WD M/T|GLS 기본형",
              "LPG 킹캡 초장축 2WD A/T|L 라이트",
              "LPG 킹캡 초장축 2WD A/T|L 기본형",
              "LPG 킹캡 초장축 2WD A/T|스마트셀렉션 스마트",
              "LPG 킹캡 초장축 2WD A/T|GL 기본형",
              "LPG 킹캡 초장축 2WD A/T|GLS 기본형",
              "LPG 킹캡 장축 4WD M/T|GL 라이트",
              "LPG 킹캡 장축 4WD M/T|GL 기본형",
              "LPG 킹캡 장축 4WD M/T|GLS 기본형",
              "LPG 더블캡 초장축 2WD M/T|L 라이트",
              "LPG 더블캡 초장축 2WD M/T|L 기본형",
              "LPG 더블캡 초장축 2WD M/T|GL 기본형",
              "LPG 더블캡 초장축 2WD M/T|GLS 기본형",
              "LPG 더블캡 초장축 2WD A/T|L 라이트",
              "LPG 더블캡 초장축 2WD A/T|L 기본형",
              "LPG 더블캡 초장축 2WD A/T|GL 기본형",
              "LPG 더블캡 초장축 2WD A/T|GLS 기본형",
              "LPG 더블캡 장축 4WD M/T|GL 라이트",
              "LPG 더블캡 장축 4WD M/T|GL 기본형",
              "LPG 더블캡 장축 4WD M/T|GLS 플러스",
              "LPG 표준캡 초장축 2WD M/T|L 라이트",
              "LPG 표준캡 초장축 2WD M/T|L 기본형",
              "LPG 표준캡 초장축 2WD M/T|GL 기본형",
              "LPG 표준캡 초장축 2WD M/T|GLS 기본형",
              "LPG 표준캡 초장축 2WD A/T|L 라이트",
              "LPG 표준캡 초장축 2WD A/T|L 기본형",
              "LPG 표준캡 초장축 2WD A/T|GL 기본형",
              "LPG 표준캡 초장축 2WD A/T|GLS 기본형",
              "LPG 표준캡 장축 4WD M/T|GL 라이트",
              "LPG 표준캡 장축 4WD M/T|GL 기본형",
              "LPG 표준캡 장축 4WD M/T|GLS 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 스마트셀렉션 스마트",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 GL 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD M/T|1.2톤 GL 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD M/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD M/T|1.2톤 GL 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD M/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD A/T|1.2톤 GL 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD A/T|1.2톤 GLS 기본형"
            ],
            "allowedTrims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형",
              "스마트셀렉션 스마트",
              "GL 라이트",
              "GLS 플러스",
              "1.2톤 스마트셀렉션 스마트",
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          },
          {
            "id": "paint-161",
            "name": "진감청",
            "hex": "#284582",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/봉고3-진감청.webp",
            "allowedConfigurations": [
              "LPG 킹캡 초장축 2WD M/T|L 라이트",
              "LPG 킹캡 초장축 2WD M/T|L 기본형",
              "LPG 킹캡 초장축 2WD M/T|GL 기본형",
              "LPG 킹캡 초장축 2WD M/T|GLS 기본형",
              "LPG 킹캡 초장축 2WD A/T|L 라이트",
              "LPG 킹캡 초장축 2WD A/T|L 기본형",
              "LPG 킹캡 초장축 2WD A/T|스마트셀렉션 스마트",
              "LPG 킹캡 초장축 2WD A/T|GL 기본형",
              "LPG 킹캡 초장축 2WD A/T|GLS 기본형",
              "LPG 킹캡 장축 4WD M/T|GL 라이트",
              "LPG 킹캡 장축 4WD M/T|GL 기본형",
              "LPG 킹캡 장축 4WD M/T|GLS 기본형",
              "LPG 더블캡 초장축 2WD M/T|L 라이트",
              "LPG 더블캡 초장축 2WD M/T|L 기본형",
              "LPG 더블캡 초장축 2WD M/T|GL 기본형",
              "LPG 더블캡 초장축 2WD M/T|GLS 기본형",
              "LPG 더블캡 초장축 2WD A/T|L 라이트",
              "LPG 더블캡 초장축 2WD A/T|L 기본형",
              "LPG 더블캡 초장축 2WD A/T|GL 기본형",
              "LPG 더블캡 초장축 2WD A/T|GLS 기본형",
              "LPG 더블캡 장축 4WD M/T|GL 라이트",
              "LPG 더블캡 장축 4WD M/T|GL 기본형",
              "LPG 더블캡 장축 4WD M/T|GLS 플러스",
              "LPG 표준캡 초장축 2WD M/T|L 라이트",
              "LPG 표준캡 초장축 2WD M/T|L 기본형",
              "LPG 표준캡 초장축 2WD M/T|GL 기본형",
              "LPG 표준캡 초장축 2WD M/T|GLS 기본형",
              "LPG 표준캡 초장축 2WD A/T|L 라이트",
              "LPG 표준캡 초장축 2WD A/T|L 기본형",
              "LPG 표준캡 초장축 2WD A/T|GL 기본형",
              "LPG 표준캡 초장축 2WD A/T|GLS 기본형",
              "LPG 표준캡 장축 4WD M/T|GL 라이트",
              "LPG 표준캡 장축 4WD M/T|GL 기본형",
              "LPG 표준캡 장축 4WD M/T|GLS 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 스마트셀렉션 스마트",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 GL 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD M/T|1.2톤 GL 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD M/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD M/T|1.2톤 GL 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD M/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD A/T|1.2톤 GL 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD A/T|1.2톤 GLS 기본형"
            ],
            "allowedTrims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형",
              "스마트셀렉션 스마트",
              "GL 라이트",
              "GLS 플러스",
              "1.2톤 스마트셀렉션 스마트",
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          },
          {
            "id": "paint-163",
            "name": "퓨어 베이지",
            "hex": "#b7b2a6",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/봉고3-퓨어 베이지.webp",
            "allowedConfigurations": [
              "LPG 킹캡 초장축 2WD M/T|L 라이트",
              "LPG 킹캡 초장축 2WD M/T|L 기본형",
              "LPG 킹캡 초장축 2WD M/T|GL 기본형",
              "LPG 킹캡 초장축 2WD M/T|GLS 기본형",
              "LPG 킹캡 초장축 2WD A/T|L 라이트",
              "LPG 킹캡 초장축 2WD A/T|L 기본형",
              "LPG 킹캡 초장축 2WD A/T|스마트셀렉션 스마트",
              "LPG 킹캡 초장축 2WD A/T|GL 기본형",
              "LPG 킹캡 초장축 2WD A/T|GLS 기본형",
              "LPG 킹캡 장축 4WD M/T|GL 라이트",
              "LPG 킹캡 장축 4WD M/T|GL 기본형",
              "LPG 킹캡 장축 4WD M/T|GLS 기본형",
              "LPG 더블캡 초장축 2WD M/T|L 라이트",
              "LPG 더블캡 초장축 2WD M/T|L 기본형",
              "LPG 더블캡 초장축 2WD M/T|GL 기본형",
              "LPG 더블캡 초장축 2WD M/T|GLS 기본형",
              "LPG 더블캡 초장축 2WD A/T|L 라이트",
              "LPG 더블캡 초장축 2WD A/T|L 기본형",
              "LPG 더블캡 초장축 2WD A/T|GL 기본형",
              "LPG 더블캡 초장축 2WD A/T|GLS 기본형",
              "LPG 더블캡 장축 4WD M/T|GL 라이트",
              "LPG 더블캡 장축 4WD M/T|GL 기본형",
              "LPG 더블캡 장축 4WD M/T|GLS 플러스",
              "LPG 표준캡 초장축 2WD M/T|L 라이트",
              "LPG 표준캡 초장축 2WD M/T|L 기본형",
              "LPG 표준캡 초장축 2WD M/T|GL 기본형",
              "LPG 표준캡 초장축 2WD M/T|GLS 기본형",
              "LPG 표준캡 초장축 2WD A/T|L 라이트",
              "LPG 표준캡 초장축 2WD A/T|L 기본형",
              "LPG 표준캡 초장축 2WD A/T|GL 기본형",
              "LPG 표준캡 초장축 2WD A/T|GLS 기본형",
              "LPG 표준캡 장축 4WD M/T|GL 라이트",
              "LPG 표준캡 장축 4WD M/T|GL 기본형",
              "LPG 표준캡 장축 4WD M/T|GLS 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 스마트셀렉션 스마트",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 GL 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD A/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD M/T|1.2톤 GL 기본형",
              "1.2톤 LPG 킹캡 초장축 2WD M/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD M/T|1.2톤 GL 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD M/T|1.2톤 GLS 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD A/T|1.2톤 GL 기본형",
              "1.2톤 LPG 표준캡 초장축 2WD A/T|1.2톤 GLS 기본형"
            ],
            "allowedTrims": [
              "L 라이트",
              "L 기본형",
              "GL 기본형",
              "GLS 기본형",
              "스마트셀렉션 스마트",
              "GL 라이트",
              "GLS 플러스",
              "1.2톤 스마트셀렉션 스마트",
              "1.2톤 GL 기본형",
              "1.2톤 GLS 기본형"
            ]
          }
        ]
      },
      {
        "name": "셀토스",
        "detailModels": [
          {
            "name": "1.6 가솔린 터보",
            "trims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "name": "1.6 가솔린 터보 AWD",
            "trims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-165",
            "name": "스노우 화이트 펄",
            "hex": "#d4d6d6",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-스노우 화이트 펄.webp?v=b452dda0eb94",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|트렌디",
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|트렌디",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-166",
            "name": "아이보리 실버",
            "hex": "#b8b7ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-아이보리 실버.webp?v=82a742f01b29",
            "allowedConfigurations": [
              "1.6 가솔린 터보|트렌디",
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|트렌디",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-167",
            "name": "아이스버그 그린",
            "hex": "#536362",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-아이스버그 그린.webp?v=b6a024ac6092",
            "allowedConfigurations": [
              "1.6 가솔린 터보|트렌디",
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|트렌디",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-169",
            "name": "프로스트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-프로스트 블루.webp?v=0cbc51e5484a",
            "allowedConfigurations": [
              "1.6 가솔린 터보|트렌디",
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|트렌디",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-164",
            "name": "그래비티 그레이",
            "hex": "#313538",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-그래비티 그레이.webp?v=eba069cf4fdf",
            "allowedConfigurations": [
              "1.6 가솔린 터보|트렌디",
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|트렌디",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-168",
            "name": "퓨전 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-퓨전 블랙.webp?v=83a4f60b8694",
            "allowedConfigurations": [
              "1.6 가솔린 터보|트렌디",
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|트렌디",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-seltos-two-tone-white",
            "name": "퓨전 블랙+스노우 화이트 펄 (투톤)",
            "hex": "#d4d6d6",
            "roofHex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-퓨전 블랙+스노우 화이트 펄.webp?v=159dff99823c",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-seltos-two-tone-green",
            "name": "퓨전 블랙+아이스버그 그린 (투톤)",
            "hex": "#536362",
            "roofHex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-퓨전 블랙+아이스버그 그린.webp?v=fd2cbbb1e361",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "시그니처",
              "X-Line"
            ]
          }
        ]
      },
      {
        "name": "셀토스 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-495",
            "name": "스노우 화이트 펄",
            "hex": "#d4d6d6",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-스노우 화이트 펄.webp?v=b452dda0eb94",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-496",
            "name": "아이보리 실버",
            "hex": "#b8b7ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-아이보리 실버.webp?v=82a742f01b29",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-497",
            "name": "아이스버그 그린",
            "hex": "#536362",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-아이스버그 그린.webp?v=b6a024ac6092",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-499",
            "name": "프로스트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-프로스트 블루.webp?v=0cbc51e5484a",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-494",
            "name": "그래비티 그레이",
            "hex": "#313538",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-그래비티 그레이.webp?v=eba069cf4fdf",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-498",
            "name": "퓨전 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-퓨전 블랙.webp?v=83a4f60b8694",
            "allowedConfigurations": [
              "1.6 HEV|트렌디",
              "1.6 HEV|프레스티지",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "트렌디",
              "프레스티지",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-seltos-hybrid-two-tone-white",
            "name": "퓨전 블랙+스노우 화이트 펄 (투톤)",
            "hex": "#d4d6d6",
            "roofHex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-퓨전 블랙+스노우 화이트 펄.webp?v=159dff99823c",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-seltos-hybrid-two-tone-green",
            "name": "퓨전 블랙+아이스버그 그린 (투톤)",
            "hex": "#536362",
            "roofHex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/셀토스-퓨전 블랙+아이스버그 그린.webp?v=fd2cbbb1e361",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line"
            ],
            "allowedTrims": [
              "시그니처",
              "X-Line"
            ]
          }
        ]
      },
      {
        "name": "스포티지",
        "detailModels": [
          {
            "name": "1.6 가솔린 터보",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "name": "1.6 가솔린 터보 AWD",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-172",
            "name": "스노우 화이트 펄",
            "hex": "#f0f0ee",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-스노우 화이트 펄.webp?v=687c613075ed",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|노블레스",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|노블레스",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-170",
            "name": "그래비티 그레이",
            "hex": "#454b4d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-그래비티 그레이.webp?v=e76f3dbe69ef",
            "allowedConfigurations": [
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|노블레스",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|노블레스",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-175",
            "name": "헤리티지 블루",
            "hex": "#728fa2",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-헤리티지 블루.webp?v=b1bfe1378807",
            "allowedConfigurations": [
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|노블레스",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|노블레스",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-174",
            "name": "퓨전 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-퓨전 블랙.webp?v=84e3fabbd7cc",
            "allowedConfigurations": [
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|노블레스",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|노블레스",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-173",
            "name": "울프 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-울프 그레이.webp?v=7c9813062719",
            "allowedConfigurations": [
              "1.6 가솔린 터보|프레스티지",
              "1.6 가솔린 터보|노블레스",
              "1.6 가솔린 터보|시그니처",
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|프레스티지",
              "1.6 가솔린 터보 AWD|노블레스",
              "1.6 가솔린 터보 AWD|시그니처",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-sportage-shadow-matte-gray",
            "name": "쉐도우 매트 그레이",
            "hex": "#6e7375",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-쉐도우 매트 그레이.webp?v=35f846299466",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 가솔린 터보|X-Line",
              "1.6 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "X-Line"
            ]
          }
        ]
      },
      {
        "name": "스포티지 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "name": "1.6 HEV AWD",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-502",
            "name": "스노우 화이트 펄",
            "hex": "#f0f0ee",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-스노우 화이트 펄.webp?v=687c613075ed",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-500",
            "name": "그래비티 그레이",
            "hex": "#454b4d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-그래비티 그레이.webp?v=e76f3dbe69ef",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-505",
            "name": "헤리티지 블루",
            "hex": "#728fa2",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-헤리티지 블루.webp?v=b1bfe1378807",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-504",
            "name": "퓨전 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-퓨전 블랙.webp?v=84e3fabbd7cc",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-503",
            "name": "울프 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-울프 그레이.webp?v=7c9813062719",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-sportage-hybrid-shadow-matte-gray",
            "name": "쉐도우 매트 그레이",
            "hex": "#6e7375",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/스포티지-쉐도우 매트 그레이.webp?v=35f846299466",
            "surcharge": 300000,
            "allowedConfigurations": [
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "X-Line"
            ]
          }
        ]
      },
      {
        "name": "쏘렌토",
        "detailModels": [
          {
            "name": "2.5 가솔린 터보",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "블랙 에디션",
              "X-Line"
            ]
          },
          {
            "name": "2.5 가솔린 터보 AWD",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "블랙 에디션",
              "X-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-177",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-스노우 화이트 펄.webp?v=a0d6de797899",
            "surcharge": 80000,
            "allowedConfigurations": [
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|노블레스",
              "2.5 가솔린 터보|시그니처",
              "2.5 가솔린 터보|X-Line",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|노블레스",
              "2.5 가솔린 터보 AWD|시그니처",
              "2.5 가솔린 터보 AWD|X-Line",
              "2.5 가솔린 터보|블랙 에디션",
              "2.5 가솔린 터보 AWD|블랙 에디션"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션"
            ],
            "imageNote": "블랙 에디션 전용 외장 디테일은 대표 이미지와 다를 수 있습니다."
          },
          {
            "id": "paint-176",
            "name": "볼캐닉 샌드 브라운",
            "hex": "#a7a5a3",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-보캐닉 샌드 브라운.webp?v=eaf2c15bb5df",
            "allowedConfigurations": [
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|노블레스",
              "2.5 가솔린 터보|시그니처",
              "2.5 가솔린 터보|X-Line",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|노블레스",
              "2.5 가솔린 터보 AWD|시그니처",
              "2.5 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-178",
            "name": "시티스케이프 그린",
            "hex": "#5b6964",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-시티스케이프 그린.webp?v=8272962bfa6c",
            "allowedConfigurations": [
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|노블레스",
              "2.5 가솔린 터보|시그니처",
              "2.5 가솔린 터보|X-Line",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|노블레스",
              "2.5 가솔린 터보 AWD|시그니처",
              "2.5 가솔린 터보 AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-180",
            "name": "인터스텔라 그레이",
            "hex": "#36383a",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-인터스테라 그레이.webp?v=244130caad0a",
            "allowedConfigurations": [
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|노블레스",
              "2.5 가솔린 터보|시그니처",
              "2.5 가솔린 터보|X-Line",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|노블레스",
              "2.5 가솔린 터보 AWD|시그니처",
              "2.5 가솔린 터보 AWD|X-Line",
              "2.5 가솔린 터보|블랙 에디션",
              "2.5 가솔린 터보 AWD|블랙 에디션"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션"
            ],
            "imageNote": "블랙 에디션 전용 외장 디테일은 대표 이미지와 다를 수 있습니다."
          },
          {
            "id": "paint-179",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-오로라 블랙 펄.webp?v=382e3a512e3d",
            "allowedConfigurations": [
              "2.5 가솔린 터보|프레스티지",
              "2.5 가솔린 터보|노블레스",
              "2.5 가솔린 터보|시그니처",
              "2.5 가솔린 터보|X-Line",
              "2.5 가솔린 터보 AWD|프레스티지",
              "2.5 가솔린 터보 AWD|노블레스",
              "2.5 가솔린 터보 AWD|시그니처",
              "2.5 가솔린 터보 AWD|X-Line",
              "2.5 가솔린 터보|블랙 에디션",
              "2.5 가솔린 터보 AWD|블랙 에디션"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션"
            ],
            "imageNote": "블랙 에디션 전용 외장 디테일은 대표 이미지와 다를 수 있습니다."
          }
        ]
      },
      {
        "name": "쏘렌토 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "블랙 에디션",
              "X-Line"
            ]
          },
          {
            "name": "1.6 HEV AWD",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "블랙 에디션",
              "X-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-507",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-스노우 화이트 펄.webp?v=a0d6de797899",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line",
              "1.6 HEV|블랙 에디션",
              "1.6 HEV AWD|블랙 에디션"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션"
            ],
            "imageNote": "블랙 에디션 전용 외장 디테일은 대표 이미지와 다를 수 있습니다."
          },
          {
            "id": "paint-506",
            "name": "볼캐닉 샌드 브라운",
            "hex": "#a7a5a3",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-보캐닉 샌드 브라운.webp?v=eaf2c15bb5df",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-508",
            "name": "시티스케이프 그린",
            "hex": "#5b6964",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-시티스케이프 그린.webp?v=8272962bfa6c",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line"
            ]
          },
          {
            "id": "paint-510",
            "name": "인터스텔라 그레이",
            "hex": "#36383a",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-인터스테라 그레이.webp?v=244130caad0a",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line",
              "1.6 HEV|블랙 에디션",
              "1.6 HEV AWD|블랙 에디션"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션"
            ],
            "imageNote": "블랙 에디션 전용 외장 디테일은 대표 이미지와 다를 수 있습니다."
          },
          {
            "id": "paint-509",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/쏘렌토-오로라 블랙 펄.webp?v=382e3a512e3d",
            "allowedConfigurations": [
              "1.6 HEV|프레스티지",
              "1.6 HEV|노블레스",
              "1.6 HEV|시그니처",
              "1.6 HEV|X-Line",
              "1.6 HEV AWD|프레스티지",
              "1.6 HEV AWD|노블레스",
              "1.6 HEV AWD|시그니처",
              "1.6 HEV AWD|X-Line",
              "1.6 HEV|블랙 에디션",
              "1.6 HEV AWD|블랙 에디션"
            ],
            "allowedTrims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션"
            ],
            "imageNote": "블랙 에디션 전용 외장 디테일은 대표 이미지와 다를 수 있습니다."
          }
        ]
      },
      {
        "name": "카니발",
        "detailModels": [
          {
            "name": "3.5 가솔린 7인승",
            "trims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "X-Line",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ]
          },
          {
            "name": "3.5 가솔린 9인승",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-181",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-스노우 화이트 펄.webp?v=a14f0c4731b5",
            "surcharge": 80000,
            "allowedConfigurations": [
              "3.5 가솔린 7인승|노블레스",
              "3.5 가솔린 7인승|아웃도어",
              "3.5 가솔린 7인승|시그니처",
              "3.5 가솔린 7인승|X-Line",
              "3.5 가솔린 9인승|프레스티지",
              "3.5 가솔린 9인승|노블레스",
              "3.5 가솔린 9인승|시그니처",
              "3.5 가솔린 9인승|X-Line",
              "3.5 가솔린 7인승|블랙 에디션",
              "3.5 가솔린 7인승|하이루프 노블레스",
              "3.5 가솔린 7인승|하이루프 시그니처",
              "3.5 가솔린 7인승|하이루프 블랙 에디션",
              "3.5 가솔린 9인승|블랙 에디션",
              "3.5 가솔린 9인승|하이루프 노블레스",
              "3.5 가솔린 9인승|하이루프 시그니처",
              "3.5 가솔린 9인승|하이루프 블랙 에디션"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "X-Line",
              "프레스티지",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ],
            "surchargeByTrim": {
              "3.5 가솔린 7인승|하이루프 노블레스": 100000,
              "3.5 가솔린 7인승|하이루프 시그니처": 100000,
              "3.5 가솔린 7인승|하이루프 블랙 에디션": 100000,
              "3.5 가솔린 9인승|하이루프 노블레스": 100000,
              "3.5 가솔린 9인승|하이루프 시그니처": 100000,
              "3.5 가솔린 9인승|하이루프 블랙 에디션": 100000
            }
          },
          {
            "id": "paint-184",
            "name": "판테라 메탈",
            "hex": "#505354",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-판테라 메탈.webp?v=b49f71e230ad",
            "allowedConfigurations": [
              "3.5 가솔린 7인승|노블레스",
              "3.5 가솔린 7인승|아웃도어",
              "3.5 가솔린 7인승|시그니처",
              "3.5 가솔린 9인승|프레스티지",
              "3.5 가솔린 9인승|노블레스",
              "3.5 가솔린 9인승|시그니처",
              "3.5 가솔린 7인승|블랙 에디션",
              "3.5 가솔린 9인승|블랙 에디션"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "프레스티지",
              "블랙 에디션"
            ]
          },
          {
            "id": "paint-182",
            "name": "아이보리 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-아이보리 실버.webp?v=0e88f9f09c1c",
            "allowedConfigurations": [
              "3.5 가솔린 7인승|노블레스",
              "3.5 가솔린 7인승|아웃도어",
              "3.5 가솔린 7인승|시그니처",
              "3.5 가솔린 9인승|프레스티지",
              "3.5 가솔린 9인승|노블레스",
              "3.5 가솔린 9인승|시그니처"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "프레스티지"
            ]
          },
          {
            "id": "paint-183",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-오로라 블랙 펄.webp?v=bb919d90b8e2",
            "allowedConfigurations": [
              "3.5 가솔린 7인승|노블레스",
              "3.5 가솔린 7인승|아웃도어",
              "3.5 가솔린 7인승|시그니처",
              "3.5 가솔린 7인승|X-Line",
              "3.5 가솔린 9인승|프레스티지",
              "3.5 가솔린 9인승|노블레스",
              "3.5 가솔린 9인승|시그니처",
              "3.5 가솔린 9인승|X-Line",
              "3.5 가솔린 7인승|블랙 에디션",
              "3.5 가솔린 7인승|하이루프 노블레스",
              "3.5 가솔린 7인승|하이루프 시그니처",
              "3.5 가솔린 7인승|하이루프 블랙 에디션",
              "3.5 가솔린 9인승|블랙 에디션",
              "3.5 가솔린 9인승|하이루프 노블레스",
              "3.5 가솔린 9인승|하이루프 시그니처",
              "3.5 가솔린 9인승|하이루프 블랙 에디션"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "X-Line",
              "프레스티지",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ]
          },
          {
            "id": "paint-carnival-ceramic-silver",
            "name": "세라믹 실버",
            "hex": "#8d8f8a",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-세라믹 실버.webp?v=7bc52edeca99",
            "surcharge": 0,
            "allowedConfigurations": [
              "3.5 가솔린 7인승|X-Line",
              "3.5 가솔린 9인승|X-Line"
            ],
            "allowedTrims": [
              "X-Line"
            ]
          }
        ]
      },
      {
        "name": "카니발 하이브리드",
        "detailModels": [
          {
            "name": "1.6 HEV 7인승",
            "trims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "X-Line",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ]
          },
          {
            "name": "1.6 HEV 9인승",
            "trims": [
              "프레스티지",
              "노블레스",
              "시그니처",
              "X-Line",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-511",
            "name": "스노우 화이트 펄",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-스노우 화이트 펄.webp?v=a14f0c4731b5",
            "surcharge": 80000,
            "allowedConfigurations": [
              "1.6 HEV 7인승|노블레스",
              "1.6 HEV 7인승|아웃도어",
              "1.6 HEV 7인승|시그니처",
              "1.6 HEV 7인승|X-Line",
              "1.6 HEV 9인승|프레스티지",
              "1.6 HEV 9인승|노블레스",
              "1.6 HEV 9인승|시그니처",
              "1.6 HEV 9인승|X-Line",
              "1.6 HEV 7인승|블랙 에디션",
              "1.6 HEV 7인승|하이루프 노블레스",
              "1.6 HEV 7인승|하이루프 시그니처",
              "1.6 HEV 7인승|하이루프 블랙 에디션",
              "1.6 HEV 9인승|블랙 에디션",
              "1.6 HEV 9인승|하이루프 노블레스",
              "1.6 HEV 9인승|하이루프 시그니처",
              "1.6 HEV 9인승|하이루프 블랙 에디션"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "X-Line",
              "프레스티지",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ],
            "surchargeByTrim": {
              "1.6 HEV 7인승|하이루프 노블레스": 100000,
              "1.6 HEV 7인승|하이루프 시그니처": 100000,
              "1.6 HEV 7인승|하이루프 블랙 에디션": 100000,
              "1.6 HEV 9인승|하이루프 노블레스": 100000,
              "1.6 HEV 9인승|하이루프 시그니처": 100000,
              "1.6 HEV 9인승|하이루프 블랙 에디션": 100000
            }
          },
          {
            "id": "paint-514",
            "name": "판테라 메탈",
            "hex": "#505354",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-판테라 메탈.webp?v=b49f71e230ad",
            "allowedConfigurations": [
              "1.6 HEV 7인승|노블레스",
              "1.6 HEV 7인승|아웃도어",
              "1.6 HEV 7인승|시그니처",
              "1.6 HEV 9인승|프레스티지",
              "1.6 HEV 9인승|노블레스",
              "1.6 HEV 9인승|시그니처",
              "1.6 HEV 7인승|블랙 에디션",
              "1.6 HEV 9인승|블랙 에디션"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "프레스티지",
              "블랙 에디션"
            ]
          },
          {
            "id": "paint-512",
            "name": "아이보리 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-아이보리 실버.webp?v=0e88f9f09c1c",
            "allowedConfigurations": [
              "1.6 HEV 7인승|노블레스",
              "1.6 HEV 7인승|아웃도어",
              "1.6 HEV 7인승|시그니처",
              "1.6 HEV 9인승|프레스티지",
              "1.6 HEV 9인승|노블레스",
              "1.6 HEV 9인승|시그니처"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "프레스티지"
            ]
          },
          {
            "id": "paint-513",
            "name": "오로라 블랙 펄",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-오로라 블랙 펄.webp?v=bb919d90b8e2",
            "allowedConfigurations": [
              "1.6 HEV 7인승|노블레스",
              "1.6 HEV 7인승|아웃도어",
              "1.6 HEV 7인승|시그니처",
              "1.6 HEV 7인승|X-Line",
              "1.6 HEV 9인승|프레스티지",
              "1.6 HEV 9인승|노블레스",
              "1.6 HEV 9인승|시그니처",
              "1.6 HEV 9인승|X-Line",
              "1.6 HEV 7인승|블랙 에디션",
              "1.6 HEV 7인승|하이루프 노블레스",
              "1.6 HEV 7인승|하이루프 시그니처",
              "1.6 HEV 7인승|하이루프 블랙 에디션",
              "1.6 HEV 9인승|블랙 에디션",
              "1.6 HEV 9인승|하이루프 노블레스",
              "1.6 HEV 9인승|하이루프 시그니처",
              "1.6 HEV 9인승|하이루프 블랙 에디션"
            ],
            "allowedTrims": [
              "노블레스",
              "아웃도어",
              "시그니처",
              "X-Line",
              "프레스티지",
              "블랙 에디션",
              "하이루프 노블레스",
              "하이루프 시그니처",
              "하이루프 블랙 에디션"
            ]
          },
          {
            "id": "paint-carnival-hybrid-ceramic-silver",
            "name": "세라믹 실버",
            "hex": "#8d8f8a",
            "border": "#cfd5dc",
            "image": "images/vehicles/기아/카니발-세라믹 실버.webp?v=7bc52edeca99",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 HEV 7인승|X-Line",
              "1.6 HEV 9인승|X-Line"
            ],
            "allowedTrims": [
              "X-Line"
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "KGM",
    "short": "KGM",
    "market": "domestic",
    "ownBackground": false,
    "cars": [
      {
        "name": "렉스턴 뉴 아레나",
        "hidden": true,
        "detailModels": [
          {
            "name": "2.2 디젤",
            "trims": [
              "프리미엄",
              "노블레스"
            ]
          },
          {
            "name": "2.2 디젤 4WD",
            "trims": [
              "프리미엄",
              "노블레스",
              "써밋"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-22",
            "name": "스페이스 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/렉스턴 뉴 아레나-스페이스 블랙.webp",
            "allowedConfigurations": [
              "2.2 디젤|프리미엄",
              "2.2 디젤|노블레스",
              "2.2 디젤 4WD|프리미엄",
              "2.2 디젤 4WD|노블레스",
              "2.2 디젤 4WD|써밋"
            ],
            "allowedTrims": [
              "프리미엄",
              "노블레스",
              "써밋"
            ]
          },
          {
            "id": "paint-20",
            "name": "그랜드 화이트",
            "hex": "#fefefb",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/렉스턴 뉴 아레나-그랜드 화이트.webp",
            "allowedConfigurations": [
              "2.2 디젤|프리미엄",
              "2.2 디젤|노블레스",
              "2.2 디젤 4WD|프리미엄",
              "2.2 디젤 4WD|노블레스",
              "2.2 디젤 4WD|써밋"
            ],
            "allowedTrims": [
              "프리미엄",
              "노블레스",
              "써밋"
            ]
          },
          {
            "id": "paint-21",
            "name": "마블 그레이",
            "hex": "#3e4044",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/렉스턴 뉴 아레나-마블 그레이.webp",
            "allowedConfigurations": [
              "2.2 디젤|프리미엄",
              "2.2 디젤|노블레스",
              "2.2 디젤 4WD|프리미엄",
              "2.2 디젤 4WD|노블레스",
              "2.2 디젤 4WD|써밋"
            ],
            "allowedTrims": [
              "프리미엄",
              "노블레스",
              "써밋"
            ]
          },
          {
            "id": "paint-23",
            "name": "실키 화이트 펄",
            "hex": "#fefefb",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/렉스턴 뉴 아레나-실키 화이트 펄.webp",
            "surcharge": 100000,
            "allowedConfigurations": [
              "2.2 디젤|노블레스",
              "2.2 디젤 4WD|노블레스"
            ],
            "allowedTrims": [
              "노블레스"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "무쏘",
        "detailModels": [
          {
            "name": "2.0 가솔린 터보",
            "trims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "name": "2.0 가솔린 터보 4WD",
            "trims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "name": "2.0 가솔린 터보 롱 데크 4WD",
            "trims": [
              "M5",
              "M7",
              "M9"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-30",
            "name": "울트라 마린",
            "hex": "#244073",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-울트라 마린.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "id": "paint-28",
            "name": "스페이스 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-스페이스 블랙.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "id": "paint-27",
            "name": "스모크 토프",
            "hex": "#77695f",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-스모크 토프.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "id": "paint-26",
            "name": "샌드 베이지",
            "hex": "#b8a88f",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-샌드 베이지.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "id": "paint-25",
            "name": "마블 그레이",
            "hex": "#4a4c50",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-마블 그레이.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "id": "paint-24",
            "name": "그랜드 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-그랜드 화이트.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          },
          {
            "id": "paint-29",
            "name": "아마조니아 그린",
            "hex": "#697a72",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘-아마조니아 그린.webp",
            "allowedConfigurations": [
              "2.0 가솔린 터보|M5",
              "2.0 가솔린 터보|M7",
              "2.0 가솔린 터보|M9",
              "2.0 가솔린 터보 4WD|M5",
              "2.0 가솔린 터보 4WD|M7",
              "2.0 가솔린 터보 4WD|M9",
              "2.0 가솔린 터보 롱 데크 4WD|M5",
              "2.0 가솔린 터보 롱 데크 4WD|M7",
              "2.0 가솔린 터보 롱 데크 4WD|M9"
            ],
            "allowedTrims": [
              "M5",
              "M7",
              "M9"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "무쏘 EV",
        "detailModels": [
          {
            "name": "EV 80.6kWh",
            "trims": [
              "MX",
              "블랙 엣지"
            ]
          },
          {
            "name": "EV 80.6kWh AWD",
            "trims": [
              "MX",
              "블랙 엣지"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-31",
            "name": "그랜드 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘 EV-그랜드 화이트.webp",
            "allowedConfigurations": [
              "EV 80.6kWh|MX",
              "EV 80.6kWh|블랙 엣지",
              "EV 80.6kWh AWD|MX",
              "EV 80.6kWh AWD|블랙 엣지"
            ],
            "allowedTrims": [
              "MX",
              "블랙 엣지"
            ]
          },
          {
            "id": "paint-33",
            "name": "스페이스 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘 EV-스페이스 블랙.webp",
            "allowedConfigurations": [
              "EV 80.6kWh|MX",
              "EV 80.6kWh|블랙 엣지",
              "EV 80.6kWh AWD|MX",
              "EV 80.6kWh AWD|블랙 엣지"
            ],
            "allowedTrims": [
              "MX",
              "블랙 엣지"
            ]
          },
          {
            "id": "paint-35",
            "name": "울트라 마린",
            "hex": "#244073",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘 EV-울트라 마린.webp",
            "allowedConfigurations": [
              "EV 80.6kWh|MX",
              "EV 80.6kWh AWD|MX"
            ],
            "allowedTrims": [
              "MX"
            ]
          },
          {
            "id": "paint-32",
            "name": "마블 그레이",
            "hex": "#46474c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘 EV-마블 그레이.webp",
            "allowedConfigurations": [
              "EV 80.6kWh|MX",
              "EV 80.6kWh AWD|MX"
            ],
            "allowedTrims": [
              "MX"
            ]
          },
          {
            "id": "paint-34",
            "name": "아마조니아 그린",
            "hex": "#697a72",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/무쏘 EV-아마조니아 그린.webp",
            "allowedConfigurations": [
              "EV 80.6kWh|MX",
              "EV 80.6kWh AWD|MX"
            ],
            "allowedTrims": [
              "MX"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "액티언",
        "detailModels": [
          {
            "name": "1.5 가솔린 터보",
            "trims": [
              "S8"
            ]
          },
          {
            "name": "1.5 가솔린 터보 AWD",
            "trims": [
              "S8"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-43",
            "name": "그랜드 화이트 원톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-그랜드 화이트 원톤.webp?v=14192c8e9364",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-45",
            "name": "라떼 그레이지 원톤",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-라떼 그레이지 원톤.webp?v=90a70fc17296",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-46",
            "name": "스칼렛 그로브 원톤",
            "hex": "#7f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-스칼렛 그로브 원톤.webp?v=53bccfbc369d",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-49",
            "name": "플라즈마 섀도우 원톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-플라즈마 섀도우 원톤.webp?v=8bfb3c86b24d",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-48",
            "name": "포레스트 그린 원톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-포레스트 그린 원톤.webp?v=daded8766db0",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-47",
            "name": "스페이스 블랙 원톤",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-스페이스 블랙 원톤.webp?v=d2d0990a00d2",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-44",
            "name": "댄디 블루 원톤",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-댄디 블루 원톤.webp?v=5133c33ccee1",
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-two-tone-1",
            "name": "그랜드 화이트 투톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-그랜드 화이트 투톤.webp?v=71238ee013e4",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-two-tone-2",
            "name": "스칼렛 그로브 투톤",
            "hex": "#7f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-스칼렛 그로브 투톤.webp?v=4c797f5c74c9",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-two-tone-3",
            "name": "플라즈마 섀도우 투톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-플라즈마 섀도우 투톤.webp?v=eddafa54fe3c",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-two-tone-4",
            "name": "라떼 그레이지 투톤",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-라떼 그레이지 투톤.webp?v=6808d802c26e",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-two-tone-5",
            "name": "포레스트 그린 투톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언-포레스트 그린 투톤.webp?v=83538e83badf",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|S8",
              "1.5 가솔린 터보 AWD|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "액티언 하이브리드",
        "detailModels": [
          {
            "name": "1.5 HEV",
            "trims": [
              "S8"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-36",
            "name": "그랜드 화이트 원톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-그랜드 화이트 원톤.webp?v=14192c8e9364",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-39",
            "name": "스칼렛 그로브 원톤",
            "hex": "#7f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-스칼렛 그로브 원톤.webp?v=53bccfbc369d",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-42",
            "name": "플라즈마 섀도우 원톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-플라즈마 섀도우 원톤.webp?v=8bfb3c86b24d",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-38",
            "name": "라떼 그레이지 원톤",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-라떼 그레이지 원톤.webp?v=90a70fc17296",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-41",
            "name": "포레스트 그린 원톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-포레스트 그린 원톤.webp?v=daded8766db0",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-40",
            "name": "스페이스 블랙 원톤",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-스페이스 블랙 원톤.webp?v=d2d0990a00d2",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-37",
            "name": "댄디 블루 원톤",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-댄디 블루 원톤.webp?v=5133c33ccee1",
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-hybrid-two-tone-1",
            "name": "그랜드 화이트 투톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-그랜드 화이트 투톤.webp?v=71238ee013e4",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-hybrid-two-tone-2",
            "name": "스칼렛 그로브 투톤",
            "hex": "#7f3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-스칼렛 그로브 투톤.webp?v=4c797f5c74c9",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-hybrid-two-tone-3",
            "name": "플라즈마 섀도우 투톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-플라즈마 섀도우 투톤.webp?v=eddafa54fe3c",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-hybrid-two-tone-4",
            "name": "라떼 그레이지 투톤",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-라떼 그레이지 투톤.webp?v=6808d802c26e",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          },
          {
            "id": "paint-actyon-hybrid-two-tone-5",
            "name": "포레스트 그린 투톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/액티언 하이브리드-포레스트 그린 투톤.webp?v=83538e83badf",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|S8"
            ],
            "allowedTrims": [
              "S8"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "토레스",
        "detailModels": [
          {
            "name": "1.5 가솔린 터보",
            "trims": [
              "T5",
              "T7"
            ]
          },
          {
            "name": "1.5 가솔린 터보 4WD",
            "trims": [
              "T5",
              "T7"
            ]
          },
          {
            "name": "1.5 가솔린 터보 밴",
            "trims": [
              "TV5",
              "TV7"
            ]
          },
          {
            "name": "1.5 가솔린 터보 밴 4WD",
            "trims": [
              "TV7"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-68",
            "name": "플라즈마 섀도우 원톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-플라즈마 섀도우 원톤.webp",
            "allowedConfigurations": [
              "1.5 가솔린 터보|T5",
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T5",
              "1.5 가솔린 터보 4WD|T7",
              "1.5 가솔린 터보 밴|TV5",
              "1.5 가솔린 터보 밴|TV7",
              "1.5 가솔린 터보 밴 4WD|TV7"
            ],
            "allowedTrims": [
              "T5",
              "T7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-60",
            "name": "그랜드 화이트 원톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-그랜드 화이트 원톤.webp",
            "allowedConfigurations": [
              "1.5 가솔린 터보|T5",
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T5",
              "1.5 가솔린 터보 4WD|T7",
              "1.5 가솔린 터보 밴|TV5",
              "1.5 가솔린 터보 밴|TV7",
              "1.5 가솔린 터보 밴 4WD|TV7"
            ],
            "allowedTrims": [
              "T5",
              "T7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-63",
            "name": "라떼 그레이지 원톤",
            "hex": "#aea59c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-라떼 그레이지 원톤.webp",
            "allowedConfigurations": [
              "1.5 가솔린 터보|T5",
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T5",
              "1.5 가솔린 터보 4WD|T7",
              "1.5 가솔린 터보 밴|TV5",
              "1.5 가솔린 터보 밴|TV7",
              "1.5 가솔린 터보 밴 4WD|TV7"
            ],
            "allowedTrims": [
              "T5",
              "T7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-65",
            "name": "스페이스 블랙 원톤",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-스페이스 블랙 원톤.webp",
            "allowedConfigurations": [
              "1.5 가솔린 터보|T5",
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T5",
              "1.5 가솔린 터보 4WD|T7",
              "1.5 가솔린 터보 밴|TV5",
              "1.5 가솔린 터보 밴|TV7",
              "1.5 가솔린 터보 밴 4WD|TV7"
            ],
            "allowedTrims": [
              "T5",
              "T7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-62",
            "name": "댄디 블루 원톤",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-댄디 블루 원톤.webp",
            "allowedConfigurations": [
              "1.5 가솔린 터보|T5",
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T5",
              "1.5 가솔린 터보 4WD|T7",
              "1.5 가솔린 터보 밴|TV5",
              "1.5 가솔린 터보 밴|TV7",
              "1.5 가솔린 터보 밴 4WD|TV7"
            ],
            "allowedTrims": [
              "T5",
              "T7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-66",
            "name": "포레스트 그린 원톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-포레스트 그린 원톤.webp",
            "allowedConfigurations": [
              "1.5 가솔린 터보|T5",
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T5",
              "1.5 가솔린 터보 4WD|T7",
              "1.5 가솔린 터보 밴|TV5",
              "1.5 가솔린 터보 밴|TV7",
              "1.5 가솔린 터보 밴 4WD|TV7"
            ],
            "allowedTrims": [
              "T5",
              "T7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-69",
            "name": "플라즈마 섀도우 투톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-플라즈마 섀도우 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          },
          {
            "id": "paint-61",
            "name": "그랜드 화이트 투톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-그랜드 화이트 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          },
          {
            "id": "paint-64",
            "name": "라떼 그레이지 투톤",
            "hex": "#aea59c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-라떼 그레이지 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          },
          {
            "id": "paint-67",
            "name": "포레스트 그린 투톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스-포레스트 그린 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 가솔린 터보|T7",
              "1.5 가솔린 터보 4WD|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "토레스 하이브리드",
        "detailModels": [
          {
            "name": "1.5 HEV",
            "trims": [
              "T5",
              "T7"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-58",
            "name": "플라즈마 섀도우 원톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-플라즈마 섀도우 원톤.webp",
            "allowedConfigurations": [
              "1.5 HEV|T5",
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T5",
              "T7"
            ]
          },
          {
            "id": "paint-50",
            "name": "그랜드 화이트 원톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-그랜드 화이트 원톤.webp",
            "allowedConfigurations": [
              "1.5 HEV|T5",
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T5",
              "T7"
            ]
          },
          {
            "id": "paint-53",
            "name": "라떼 그레이지 원톤",
            "hex": "#aea59c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-라떼 그레이지 원톤.webp",
            "allowedConfigurations": [
              "1.5 HEV|T5",
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T5",
              "T7"
            ]
          },
          {
            "id": "paint-55",
            "name": "스페이스 블랙 원톤",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-스페이스 블랙 원톤.webp",
            "allowedConfigurations": [
              "1.5 HEV|T5",
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T5",
              "T7"
            ]
          },
          {
            "id": "paint-52",
            "name": "댄디 블루 원톤",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-댄디 블루 원톤.webp",
            "allowedConfigurations": [
              "1.5 HEV|T5",
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T5",
              "T7"
            ]
          },
          {
            "id": "paint-56",
            "name": "포레스트 그린 원톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-포레스트 그린 원톤.webp",
            "allowedConfigurations": [
              "1.5 HEV|T5",
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T5",
              "T7"
            ]
          },
          {
            "id": "paint-59",
            "name": "플라즈마 섀도우 투톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-플라즈마 섀도우 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          },
          {
            "id": "paint-51",
            "name": "그랜드 화이트 투톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-그랜드 화이트 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          },
          {
            "id": "paint-54",
            "name": "라떼 그레이지 투톤",
            "hex": "#aea59c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-라떼 그레이지 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          },
          {
            "id": "paint-57",
            "name": "포레스트 그린 투톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 하이브리드-포레스트 그린 투톤.webp",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|T7"
            ],
            "allowedTrims": [
              "T7"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "토레스 EVX",
        "detailModels": [
          {
            "name": "EV 80.6kWh",
            "trims": [
              "E5",
              "E7"
            ]
          },
          {
            "name": "EV 80.6kWh 밴",
            "trims": [
              "TV5",
              "TV7"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-70",
            "name": "그랜드 화이트 원톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-그랜드 화이트 원톤.webp?v=a45abbd1ec96",
            "allowedConfigurations": [
              "EV 80.6kWh|E5",
              "EV 80.6kWh|E7",
              "EV 80.6kWh 밴|TV5",
              "EV 80.6kWh 밴|TV7"
            ],
            "allowedTrims": [
              "E5",
              "E7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-75",
            "name": "플라즈마 섀도우 원톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-플라즈마 섀도우 원톤.webp?v=d856818f78de",
            "allowedConfigurations": [
              "EV 80.6kWh|E5",
              "EV 80.6kWh|E7",
              "EV 80.6kWh 밴|TV5",
              "EV 80.6kWh 밴|TV7"
            ],
            "allowedTrims": [
              "E5",
              "E7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-72",
            "name": "라떼 그레이지 원톤",
            "hex": "#aea59c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-라떼 그레이지 원톤.webp?v=e3b5beddf2dd",
            "allowedConfigurations": [
              "EV 80.6kWh|E5",
              "EV 80.6kWh|E7",
              "EV 80.6kWh 밴|TV5",
              "EV 80.6kWh 밴|TV7"
            ],
            "allowedTrims": [
              "E5",
              "E7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-73",
            "name": "스페이스 블랙 원톤",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-스페이스 블랙 원톤.webp?v=60b7a4f9bcbd",
            "allowedConfigurations": [
              "EV 80.6kWh|E5",
              "EV 80.6kWh|E7",
              "EV 80.6kWh 밴|TV5",
              "EV 80.6kWh 밴|TV7"
            ],
            "allowedTrims": [
              "E5",
              "E7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-74",
            "name": "포레스트 그린 원톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-포레스트 그린 원톤.webp?v=603a3176f279",
            "allowedConfigurations": [
              "EV 80.6kWh|E5",
              "EV 80.6kWh|E7",
              "EV 80.6kWh 밴|TV5",
              "EV 80.6kWh 밴|TV7"
            ],
            "allowedTrims": [
              "E5",
              "E7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-71",
            "name": "댄디 블루 원톤",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-댄디 블루 원톤.webp?v=411d284a556a",
            "allowedConfigurations": [
              "EV 80.6kWh|E5",
              "EV 80.6kWh|E7",
              "EV 80.6kWh 밴|TV5",
              "EV 80.6kWh 밴|TV7"
            ],
            "allowedTrims": [
              "E5",
              "E7",
              "TV5",
              "TV7"
            ]
          },
          {
            "id": "paint-evx-two-tone-1",
            "name": "그랜드 화이트 투톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-그랜드 화이트 투톤.webp?v=31ca61deca9a",
            "surcharge": 500000,
            "allowedConfigurations": [
              "EV 80.6kWh|E7"
            ],
            "allowedTrims": [
              "E7"
            ]
          },
          {
            "id": "paint-evx-two-tone-2",
            "name": "플라즈마 섀도우 투톤",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-플라즈마 섀도우 투톤.webp?v=e5b91a433dc2",
            "surcharge": 500000,
            "allowedConfigurations": [
              "EV 80.6kWh|E7"
            ],
            "allowedTrims": [
              "E7"
            ]
          },
          {
            "id": "paint-evx-two-tone-3",
            "name": "라떼 그레이지 투톤",
            "hex": "#aea59c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-라떼 그레이지 투톤.webp?v=a5077fc87b5b",
            "surcharge": 500000,
            "allowedConfigurations": [
              "EV 80.6kWh|E7"
            ],
            "allowedTrims": [
              "E7"
            ]
          },
          {
            "id": "paint-evx-two-tone-4",
            "name": "포레스트 그린 투톤",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/토레스 EVX-포레스트 그린 투톤.webp?v=6859d36ed298",
            "surcharge": 500000,
            "allowedConfigurations": [
              "EV 80.6kWh|E7"
            ],
            "allowedTrims": [
              "E7"
            ]
          }
        ],
        "showPaintTrimGuide": true
      },
      {
        "name": "티볼리",
        "detailModels": [
          {
            "name": "1.6 가솔린",
            "trims": [
              "V1",
              "V3"
            ]
          },
          {
            "name": "1.5 가솔린 터보",
            "trims": [
              "V5",
              "V7"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-76",
            "name": "그랜드 화이트 원톤",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-그랜드 화이트 원톤.webp?v=1e437274d492",
            "allowedConfigurations": [
              "1.6 가솔린|V1",
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V5",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V1",
              "V3",
              "V5",
              "V7"
            ]
          },
          {
            "id": "paint-78",
            "name": "라떼 그레이지 원톤",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-라떼 그레이지 원톤.webp?v=b61b5316cce9",
            "allowedConfigurations": [
              "1.6 가솔린|V1",
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V5",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V1",
              "V3",
              "V5",
              "V7"
            ]
          },
          {
            "id": "paint-79",
            "name": "스페이스 블랙 원톤",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-스페이스 블랙 원톤.webp?v=432723e1be96",
            "allowedConfigurations": [
              "1.6 가솔린|V1",
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V5",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V1",
              "V3",
              "V5",
              "V7"
            ]
          },
          {
            "id": "paint-77",
            "name": "댄디 블루 원톤",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-댄디 블루 원톤.webp?v=01244d6e8b7f",
            "allowedConfigurations": [
              "1.6 가솔린|V1",
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V5",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V1",
              "V3",
              "V5",
              "V7"
            ]
          },
          {
            "id": "paint-tivoli-two-tone-1",
            "name": "그랜드 화이트 투톤",
            "hex": "#f3f2ed",
            "roofHex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-그랜드 화이트 투톤.webp?v=fe7977c742db",
            "surcharge": 410000,
            "allowedConfigurations": [
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V3",
              "V7"
            ]
          },
          {
            "id": "paint-tivoli-two-tone-2",
            "name": "라떼 그레이지 투톤",
            "hex": "#7e858d",
            "roofHex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-라떼 그레이지 투톤.webp?v=f6e27124fd71",
            "surcharge": 410000,
            "allowedConfigurations": [
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V3",
              "V7"
            ]
          },
          {
            "id": "paint-tivoli-two-tone-3",
            "name": "스페이스 블랙 투톤",
            "hex": "#17191c",
            "roofHex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-스페이스 블랙 투톤.webp?v=556902a6fd2a",
            "surcharge": 410000,
            "allowedConfigurations": [
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V3",
              "V7"
            ]
          },
          {
            "id": "paint-tivoli-two-tone-4",
            "name": "댄디 블루 투톤",
            "hex": "#315d88",
            "roofHex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/KGM/티볼리-댄디 블루 투톤.webp?v=93f27c3b2825",
            "surcharge": 410000,
            "allowedConfigurations": [
              "1.6 가솔린|V3",
              "1.5 가솔린 터보|V7"
            ],
            "allowedTrims": [
              "V3",
              "V7"
            ]
          }
        ],
        "showPaintTrimGuide": true
      }
    ]
  },
  {
    "name": "르노",
    "short": "RENAULT",
    "market": "domestic",
    "ownBackground": false,
    "cars": [
      {
        "name": "그랑 콜레오스",
        "detailModels": [
          {
            "name": "2.0 가솔린",
            "trims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ]
          },
          {
            "name": "2.0 가솔린 4WD",
            "trims": [
              "Iconic"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-185",
            "name": "메탈릭 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-메탈릭 블랙.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 0,
            "allowedConfigurations": [
              "2.0 가솔린|Techno",
              "2.0 가솔린|Iconic",
              "2.0 가솔린|Esprit Alpine",
              "2.0 가솔린 4WD|Iconic"
            ]
          },
          {
            "id": "paint-189",
            "name": "어반 그레이",
            "hex": "#2e3034",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-어반 그레이.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 0,
            "allowedConfigurations": [
              "2.0 가솔린|Techno",
              "2.0 가솔린|Iconic",
              "2.0 가솔린|Esprit Alpine",
              "2.0 가솔린 4WD|Iconic"
            ]
          },
          {
            "id": "paint-190",
            "name": "클라우드 펄",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-클라우드 펄.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 300000,
            "allowedConfigurations": [
              "2.0 가솔린|Techno",
              "2.0 가솔린|Iconic",
              "2.0 가솔린|Esprit Alpine",
              "2.0 가솔린 4WD|Iconic"
            ]
          },
          {
            "id": "paint-188",
            "name": "새틴 유니버스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-새틴 유니버스 화이트.webp",
            "allowedTrims": [
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 500000,
            "allowedConfigurations": [
              "2.0 가솔린|Iconic",
              "2.0 가솔린|Esprit Alpine",
              "2.0 가솔린 4WD|Iconic"
            ]
          }
        ]
      },
      {
        "name": "그랑 콜레오스 하이브리드 E-Tech",
        "detailModels": [
          {
            "name": "1.5 HEV",
            "trims": [
              "Techno",
              "Iconic",
              "Esprit Alpine",
              "Esprit Alpine étoile"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-582",
            "name": "메탈릭 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-메탈릭 블랙.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.5 HEV|Techno",
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          },
          {
            "id": "paint-586",
            "name": "어반 그레이",
            "hex": "#2e3034",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-어반 그레이.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.5 HEV|Techno",
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          },
          {
            "id": "paint-587",
            "name": "클라우드 펄",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-클라우드 펄.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine",
              "Esprit Alpine étoile"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 300000,
            "surchargeByTrim": {
              "1.5 HEV|Esprit Alpine étoile": 0
            },
            "allowedConfigurations": [
              "1.5 HEV|Techno",
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine",
              "1.5 HEV|Esprit Alpine étoile"
            ]
          },
          {
            "id": "paint-585",
            "name": "새틴 유니버스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/그랑콜레오스-새틴 유니버스 화이트.webp",
            "allowedTrims": [
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surcharge": 500000,
            "allowedConfigurations": [
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          }
        ]
      },
      {
        "name": "아르카나",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "1.6 가솔린",
            "trims": [
              "Iconic"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-191",
            "name": "메탈릭 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/아르카나-메탈릭 블랙.webp",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 가솔린|Iconic"
            ],
            "allowedTrims": [
              "Iconic"
            ]
          },
          {
            "id": "paint-192",
            "name": "어반 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/아르카나-어반 그레이.webp",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 가솔린|Iconic"
            ],
            "allowedTrims": [
              "Iconic"
            ]
          },
          {
            "id": "paint-193",
            "name": "클라우드 펄",
            "hex": "#fafafc",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/아르카나-클라우드 펄.webp",
            "surcharge": 150000,
            "allowedConfigurations": [
              "1.6 가솔린|Iconic"
            ],
            "allowedTrims": [
              "Iconic"
            ]
          }
        ]
      },
      {
        "name": "아르카나 하이브리드",
        "showPaintTrimGuide": true,
        "detailModels": [
          {
            "name": "1.6 HEV",
            "trims": [
              "Iconic"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-588",
            "name": "메탈릭 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/아르카나-메탈릭 블랙.webp",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 HEV|Iconic"
            ],
            "allowedTrims": [
              "Iconic"
            ]
          },
          {
            "id": "paint-589",
            "name": "어반 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/아르카나-어반 그레이.webp",
            "surcharge": 0,
            "allowedConfigurations": [
              "1.6 HEV|Iconic"
            ],
            "allowedTrims": [
              "Iconic"
            ]
          },
          {
            "id": "paint-590",
            "name": "클라우드 펄",
            "hex": "#fafafc",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/아르카나-클라우드 펄.webp",
            "surcharge": 150000,
            "allowedConfigurations": [
              "1.6 HEV|Iconic"
            ],
            "allowedTrims": [
              "Iconic"
            ]
          }
        ]
      },
      {
        "name": "필랑트 하이브리드 E-Tech",
        "detailModels": [
          {
            "name": "1.5 HEV",
            "trims": [
              "Techno",
              "Iconic",
              "Esprit Alpine",
              "Noir Edition"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-194",
            "name": "메탈릭 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/필랑트-메탈릭 블랙.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine",
              "Noir Edition"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "allowedConfigurations": [
              "1.5 HEV|Techno",
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine",
              "1.5 HEV|Noir Edition"
            ]
          },
          {
            "id": "paint-197",
            "name": "어반 그레이",
            "hex": "#34383b",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/필랑트-어반 그레이.webp",
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "allowedConfigurations": [
              "1.5 HEV|Techno",
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          },
          {
            "id": "paint-195",
            "name": "새틴 유니버스 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/필랑트-새틴 유니버스 화이트.webp",
            "surcharge": 500000,
            "allowedTrims": [
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surchargeByTrim": {
              "1.5 HEV|Iconic": 0
            },
            "allowedConfigurations": [
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          },
          {
            "id": "paint-196",
            "name": "새틴 포레스트 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/필랑트-새틴 포레스트 블랙.webp",
            "surcharge": 500000,
            "allowedTrims": [
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "surchargeByTrim": {
              "1.5 HEV|Iconic": 0
            },
            "allowedConfigurations": [
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          },
          {
            "id": "paint-198",
            "name": "클라우드 펄",
            "hex": "#d0d2d6",
            "border": "#cfd5dc",
            "image": "images/vehicles/르노/필랑트-클라우드 펄.webp",
            "surcharge": 300000,
            "allowedTrims": [
              "Techno",
              "Iconic",
              "Esprit Alpine"
            ],
            "imageNote": "트림별 차이가 있을 수 있습니다.",
            "allowedConfigurations": [
              "1.5 HEV|Techno",
              "1.5 HEV|Iconic",
              "1.5 HEV|Esprit Alpine"
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "쉐보레",
    "short": "CHEVROLET",
    "market": "domestic",
    "ownBackground": false,
    "cars": [
      {
        "name": "트랙스 크로스오버",
        "detailModels": [
          {
            "name": "1.2 가솔린",
            "trims": [
              "LS DELUXE",
              "Redline",
              "ACTIV",
              "RS"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-267",
            "name": "퓨어 화이트",
            "hex": "#e6eef2",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트랙스 RS-퓨어 화이트.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "LS DELUXE",
              "Redline",
              "ACTIV",
              "RS"
            ],
            "trimImages": {
              "LS DELUXE": "images/vehicles/쉐보레/트랙스 LS DELUXE-퓨어 화이트.webp",
              "Redline": "images/vehicles/쉐보레/트랙스 Redline-퓨어 화이트.webp",
              "ACTIV": "images/vehicles/쉐보레/트랙스 ACTIV-퓨어 화이트.webp",
              "RS": "images/vehicles/쉐보레/트랙스 RS-퓨어 화이트.webp"
            },
            "legacyIds": [
              "paint-trax-ls-deluxe-pure-white",
              "paint-trax-redline-pure-white",
              "paint-trax-activ-pure-white"
            ],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.2 가솔린|LS DELUXE",
              "1.2 가솔린|Redline",
              "1.2 가솔린|ACTIV",
              "1.2 가솔린|RS"
            ]
          },
          {
            "id": "paint-263",
            "name": "모던 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트랙스 RS-모던 블랙.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "LS DELUXE",
              "Redline",
              "ACTIV",
              "RS"
            ],
            "trimImages": {
              "LS DELUXE": "images/vehicles/쉐보레/트랙스 LS DELUXE-모던 블랙.webp",
              "Redline": "images/vehicles/쉐보레/트랙스 Redline-모던 블랙.webp",
              "ACTIV": "images/vehicles/쉐보레/트랙스 ACTIV-모던 블랙.webp",
              "RS": "images/vehicles/쉐보레/트랙스 RS-모던 블랙.webp"
            },
            "legacyIds": [
              "paint-trax-ls-deluxe-modern-black",
              "paint-trax-redline-modern-black",
              "paint-trax-activ-modern-black"
            ],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.2 가솔린|LS DELUXE",
              "1.2 가솔린|Redline",
              "1.2 가솔린|ACTIV",
              "1.2 가솔린|RS"
            ]
          },
          {
            "id": "paint-265",
            "name": "스털링 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트랙스 RS-스털링 그레이.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "LS DELUXE",
              "Redline",
              "ACTIV",
              "RS"
            ],
            "trimImages": {
              "LS DELUXE": "images/vehicles/쉐보레/트랙스 LS DELUXE-스털링 그레이.webp",
              "Redline": "images/vehicles/쉐보레/트랙스 Redline-스털링 그레이.webp",
              "ACTIV": "images/vehicles/쉐보레/트랙스 ACTIV-스털링 그레이.webp",
              "RS": "images/vehicles/쉐보레/트랙스 RS-스털링 그레이.webp"
            },
            "legacyIds": [
              "paint-trax-ls-deluxe-sterling-grey",
              "paint-trax-redline-sterling-grey",
              "paint-trax-activ-sterling-grey"
            ],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.2 가솔린|LS DELUXE",
              "1.2 가솔린|Redline",
              "1.2 가솔린|ACTIV",
              "1.2 가솔린|RS"
            ]
          },
          {
            "id": "paint-266",
            "name": "칠리페퍼 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트랙스 RS-칠리페퍼 레드.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "RS"
            ],
            "trimImages": {
              "RS": "images/vehicles/쉐보레/트랙스 RS-칠리페퍼 레드.webp"
            },
            "legacyIds": [],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.2 가솔린|RS"
            ]
          },
          {
            "id": "paint-264",
            "name": "모카치노 베이지",
            "hex": "#e7e2dd",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트랙스 RS-모카치노 베이지.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "ACTIV",
              "RS"
            ],
            "trimImages": {
              "ACTIV": "images/vehicles/쉐보레/트랙스 ACTIV-모카치노 베이지.webp",
              "RS": "images/vehicles/쉐보레/트랙스 RS-모카치노 베이지.webp"
            },
            "legacyIds": [
              "paint-trax-activ-mochaccino-beige"
            ],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.2 가솔린|ACTIV",
              "1.2 가솔린|RS"
            ]
          },
          {
            "id": "paint-trax-activ-pistachio-khaki",
            "name": "피스타치오 카키",
            "hex": "#485b3f",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트랙스 ACTIV-피스타치오 카키.webp",
            "representativeTrim": "ACTIV",
            "allowedTrims": [
              "ACTIV"
            ],
            "trimImages": {
              "ACTIV": "images/vehicles/쉐보레/트랙스 ACTIV-피스타치오 카키.webp"
            },
            "legacyIds": [],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.2 가솔린|ACTIV"
            ]
          }
        ]
      },
      {
        "name": "트레일블레이저",
        "detailModels": [
          {
            "name": "1.35 가솔린",
            "trims": [
              "Premier",
              "RS"
            ]
          },
          {
            "name": "1.35 가솔린 AWD",
            "trims": [
              "RS"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-271",
            "name": "스노우 화이트 펄",
            "hex": "#f5f5f2",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트레일블레이저 RS-스노우 화이트 펄.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "RS"
            ],
            "trimImages": {
              "RS": "images/vehicles/쉐보레/트레일블레이저 RS-스노우 화이트 펄.webp"
            },
            "legacyIds": [],
            "surcharge": 150000,
            "allowedConfigurations": [
              "1.35 가솔린|RS",
              "1.35 가솔린 AWD|RS"
            ]
          },
          {
            "id": "paint-269",
            "name": "모던 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트레일블레이저 RS-모던 블랙.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "Premier",
              "RS"
            ],
            "trimImages": {
              "RS": "images/vehicles/쉐보레/트레일블레이저 RS-모던 블랙.webp",
              "Premier": "images/vehicles/쉐보레/트레일블레이저 PREMIER-모던 블랙.webp"
            },
            "legacyIds": [
              "paint-trailblazer-premier-modern-black"
            ],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.35 가솔린|Premier",
              "1.35 가솔린|RS",
              "1.35 가솔린 AWD|RS"
            ]
          },
          {
            "id": "paint-trailblazer-premier-pure-white",
            "name": "퓨어 화이트",
            "hex": "#ffffff",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트레일블레이저 PREMIER-퓨어 화이트.webp",
            "representativeTrim": "Premier",
            "allowedTrims": [
              "Premier"
            ],
            "trimImages": {
              "Premier": "images/vehicles/쉐보레/트레일블레이저 PREMIER-퓨어 화이트.webp"
            },
            "legacyIds": [],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.35 가솔린|Premier"
            ]
          },
          {
            "id": "paint-272",
            "name": "스털링 그레이",
            "hex": "#4f5454",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트레일블레이저 RS-스털링 그레이.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "Premier",
              "RS"
            ],
            "trimImages": {
              "RS": "images/vehicles/쉐보레/트레일블레이저 RS-스털링 그레이.webp",
              "Premier": "images/vehicles/쉐보레/트레일블레이저 PREMIER-스털링 그레이.webp"
            },
            "legacyIds": [
              "paint-trailblazer-premier-sterling-grey"
            ],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.35 가솔린|Premier",
              "1.35 가솔린|RS",
              "1.35 가솔린 AWD|RS"
            ]
          },
          {
            "id": "paint-268",
            "name": "마리나 블루",
            "hex": "#55b7e9",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트레일블레이저 RS-마리나 블루.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "RS"
            ],
            "trimImages": {
              "RS": "images/vehicles/쉐보레/트레일블레이저 RS-마리나 블루.webp"
            },
            "legacyIds": [],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.35 가솔린|RS",
              "1.35 가솔린 AWD|RS"
            ]
          },
          {
            "id": "paint-270",
            "name": "모카치노 베이지",
            "hex": "#e7e2dd",
            "border": "#cfd5dc",
            "image": "images/vehicles/쉐보레/트레일블레이저 RS-모카치노 베이지.webp",
            "representativeTrim": "RS",
            "allowedTrims": [
              "RS"
            ],
            "trimImages": {
              "RS": "images/vehicles/쉐보레/트레일블레이저 RS-모카치노 베이지.webp"
            },
            "legacyIds": [],
            "surcharge": 0,
            "allowedConfigurations": [
              "1.35 가솔린|RS",
              "1.35 가솔린 AWD|RS"
            ]
          }
        ]
      }
    ]
  },
  {
    "name": "BMW",
    "short": "BMW",
    "market": "import",
    "ownBackground": false,
    "cars": [
      {
        "name": "1시리즈",
        "detailModels": [
          {
            "name": "120",
            "trims": [
              "Base",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0182",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/1시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0183",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/1시리즈-스카이스크래퍼 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0184",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/1시리즈-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0185",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/1시리즈-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "2시리즈",
        "detailModels": [
          {
            "name": "220",
            "trims": [
              "M Sport Design",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0186",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#B8B9BD",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/2시리즈-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0187",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/2시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0188",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#62635E",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/2시리즈-스카이스크래퍼 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0189",
            "name": "썬더나이트 메탈릭",
            "hex": "#624F71",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/2시리즈-썬더나이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0190",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/2시리즈-알파인 화이트.webp"
          }
        ]
      },
      {
        "name": "3시리즈",
        "detailModels": [
          {
            "name": "320i",
            "trims": [
              "A/T",
              "M Sport",
              "M Sport Pro Special Edition",
              "M Sport M Performance Parts Edition"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-1",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/3시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-2",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/3시리즈-스카이스크래퍼 그레이 메탈릭.webp"
          },
          {
            "id": "paint-3",
            "name": "아크틱 레이스 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/3시리즈-아크틱 레이스 블루 메탈릭.webp"
          },
          {
            "id": "paint-4",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/3시리즈-알파인 화이트.webp"
          }
        ]
      },
      {
        "name": "4시리즈",
        "detailModels": [
          {
            "name": "420i",
            "trims": [
              "M Sport Pro Package"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0191",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#9FA3A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/4시리즈-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0192",
            "name": "M 포티마오 브루 메탈릭",
            "hex": "#253A88",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/4시리즈-M 포티마오 브루 메탈릭.webp"
          },
          {
            "id": "paint-add-0193",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/4시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0194",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/4시리즈-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0195",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/4시리즈-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "5시리즈",
        "detailModels": [
          {
            "name": "520i",
            "trims": [
              "A/T",
              "M Sport"
            ]
          },
          {
            "name": "530i",
            "trims": [
              "A/T",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-5",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-6",
            "name": "M 카본 블랙 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-M 카본 블랙 메탈릭.webp"
          },
          {
            "id": "paint-7",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-8",
            "name": "소피스토 그레이 메탈릭",
            "hex": "#565754",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-소피스토 그레이 메탈릭.webp"
          },
          {
            "id": "paint-9",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-알파인 화이트.webp"
          },
          {
            "id": "paint-10",
            "name": "옥사이드 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-옥사이드 그레이 메탈릭.webp"
          },
          {
            "id": "paint-11",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/5시리즈-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "7시리즈",
        "detailModels": [
          {
            "name": "740d",
            "trims": [
              "M Sport Black",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0196",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/7시리즈-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0197",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/7시리즈-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0198",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/7시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-bmw-7-oxide-gray",
            "name": "옥사이드 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/7시리즈-옥사이드 그레이 메탈릭.webp"
          }
        ]
      },
      {
        "name": "8시리즈",
        "detailModels": [
          {
            "name": "M850i xDrive",
            "trims": [
              "M Performance"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0199",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/8시리즈-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0200",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/8시리즈-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0201",
            "name": "산레모 그린 메탈릭",
            "hex": "#0D330B",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/8시리즈-산레모 그린 메탈릭.webp"
          },
          {
            "id": "paint-add-0202",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#797C76",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/8시리즈-스카이스크래퍼 그레이 메탈릭.webp"
          }
        ]
      },
      {
        "name": "i4",
        "detailModels": [
          {
            "name": "M60 xDrive",
            "trims": [
              "A/T",
              "Pro"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0203",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i4-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0204",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i4-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0205",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i4-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0206",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i4-케이프 요크 그린 메탈릭.webp"
          },
          {
            "id": "paint-add-0207",
            "name": "포티마오 블루 메탈릭",
            "hex": "#172D77",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i4-포티마오 블루 메탈릭.webp"
          }
        ]
      },
      {
        "name": "i5",
        "detailModels": [
          {
            "name": "eDrive40",
            "trims": [
              "A/T",
              "M Sport"
            ]
          },
          {
            "name": "xDrive40",
            "trims": [
              "M Sport Package"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0208",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i5-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0209",
            "name": "소피스토 그레이 메탈릭",
            "hex": "#4A4B49",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i5-소피스토 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0210",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i5-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0211",
            "name": "옥사이드 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i5-옥사이드 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0212",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i5-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "i7",
        "detailModels": [
          {
            "name": "M70 xDrive",
            "trims": [
              "M performance"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0213",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i7-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0214",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i7-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0215",
            "name": "소피스토 그레이 브릴리언트 이펙트",
            "hex": "#2D2D2D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i7-소피스토 그레이 브릴리언트 이펙트.webp"
          },
          {
            "id": "paint-add-0216",
            "name": "옥사이드 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/i7-옥사이드 그레이 메탈릭.webp"
          }
        ]
      },
      {
        "name": "iX1",
        "detailModels": [
          {
            "name": "eDrive20",
            "trims": [
              "xLine"
            ]
          },
          {
            "name": "xDrive30",
            "trims": [
              "xLine",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0217",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX1-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0218",
            "name": "스페이스 실버 메탈릭",
            "hex": "#757777",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX1-스페이스 실버 메탈릭.webp"
          },
          {
            "id": "paint-add-0219",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX1-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0220",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX1-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "iX2",
        "detailModels": [
          {
            "name": "eDrive20",
            "trims": [
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0221",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX2-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0222",
            "name": "M 포티마오 블루 메탈릭",
            "hex": "#1E305A",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX2-M 포티마오 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0223",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX2-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0224",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX2-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0225",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX2-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "iX3",
        "detailModels": [
          {
            "name": "50 xDrive",
            "trims": [
              "SE",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0226",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX3-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0227",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX3-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0228",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX3-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0229",
            "name": "오션 웨이브 블루 메탈릭",
            "hex": "#414F6A",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX3-오션 웨이브 블루 메탈릭.webp"
          }
        ]
      },
      {
        "name": "IX",
        "detailModels": [
          {
            "name": "xDrive45",
            "trims": [
              "M Sport Package"
            ]
          },
          {
            "name": "xDrive60",
            "trims": [
              "M Sport Pro Package"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0230",
            "name": "M 카본 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX-M 카본 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0231",
            "name": "듄 그레이 메탈릭",
            "hex": "#C4C1B9",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX-듄 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0232",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0233",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0234",
            "name": "아틱 레이스 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX-아틱 레이스 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0235",
            "name": "어벤츄린 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/iX-어벤츄린 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "X1",
        "detailModels": [
          {
            "name": "sDrive18d",
            "trims": [
              "xLine",
              "M Sport"
            ]
          },
          {
            "name": "xDrive20i",
            "trims": [
              "xLine",
              "M Sport"
            ]
          },
          {
            "name": "M35i xDrive",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0236",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X1-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0237",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X1-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0238",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X1-케이프 요크 그린 메탈릭.webp"
          }
        ]
      },
      {
        "name": "X2",
        "detailModels": [
          {
            "name": "xDrive20i",
            "trims": [
              "M Sport Package"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0239",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X2-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0240",
            "name": "M 포티마오 블루 메탈릭",
            "hex": "#1E305D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X2-M 포티마오 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0241",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X2-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0242",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X2-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0243",
            "name": "파이어 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X2-파이어 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "X3",
        "detailModels": [
          {
            "name": "20 xDrive",
            "trims": [
              "A/T",
              "M Sport",
              "M Sport Pro"
            ]
          },
          {
            "name": "20d xDrive",
            "trims": [
              "A/T",
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-12",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X3-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-13",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X3-스카이스크래퍼 그레이 메탈릭.webp"
          },
          {
            "id": "paint-14",
            "name": "아틱 레이스 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X3-아틱 레이스 블루 메탈릭.webp"
          },
          {
            "id": "paint-15",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X3-알파인 화이트.webp"
          }
        ]
      },
      {
        "name": "X4",
        "detailModels": [
          {
            "name": "xDrive20i",
            "trims": [
              "xLine",
              "M Sport",
              "M Sport Pro"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0244",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X4-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0245",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X4-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0246",
            "name": "소피스토 그레이 브릴리언트 이펙트",
            "hex": "#433F3B",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X4-소피스토 그레이 브릴리언트 이펙트.webp"
          },
          {
            "id": "paint-add-0247",
            "name": "알파인 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X4-알파인 화이트.webp"
          },
          {
            "id": "paint-add-0248",
            "name": "파이토닉 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X4-파이토닉 블루 메탈릭.webp"
          }
        ]
      },
      {
        "name": "X5",
        "detailModels": [
          {
            "name": "xDrive30d",
            "trims": [
              "xLine (7인승)"
            ]
          },
          {
            "name": "xDrive40i",
            "trims": [
              "xLine (7인승)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-16",
            "name": "맨해튼 메탈릭",
            "hex": "#626159",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X5-맨해튼 메탈릭.webp"
          },
          {
            "id": "paint-17",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X5-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-18",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X5-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-19",
            "name": "스카이스크레이퍼 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X5-스카이스크레이퍼 그레이 메탈릭.webp"
          }
        ]
      },
      {
        "name": "X6",
        "detailModels": [
          {
            "name": "xDrive30d",
            "trims": [
              "M Sport"
            ]
          },
          {
            "name": "xDrive40i",
            "trims": [
              "M Sport"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0249",
            "name": "M 브루클린 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X6-M 브루클린 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0250",
            "name": "맨해탄 메탈릭",
            "hex": "#626159",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X6-맨해탄 메탈릭.webp"
          },
          {
            "id": "paint-add-0251",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X6-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0252",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X6-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0253",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X6-스카이스크래퍼 그레이 메탈릭.webp"
          }
        ]
      },
      {
        "name": "X7",
        "detailModels": [
          {
            "name": "xDrive40d",
            "trims": [
              "M Sport (7인승)"
            ]
          },
          {
            "name": "xDrive40i",
            "trims": [
              "M Sport (7인승)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0254",
            "name": "맨해탄 메탈릭",
            "hex": "#626159",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X7-맨해탄 메탈릭.webp"
          },
          {
            "id": "paint-add-0255",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X7-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0256",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X7-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0257",
            "name": "스카이스크래퍼 그레이 메탈릭",
            "hex": "#4D534C",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/X7-스카이스크래퍼 그레이 메탈릭.webp"
          }
        ]
      },
      {
        "name": "XM",
        "detailModels": [
          {
            "name": "XM Label",
            "trims": [
              "A/T",
              "상위형"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0258",
            "name": "BMW 인디비주얼 드라빗 그레이 메탈릭",
            "hex": "#444744",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/XM-BMW 인디비주얼 드라빗 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0259",
            "name": "미네랄 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/XM-미네랄 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0260",
            "name": "블랙 사파이어 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/XM-블랙 사파이어 메탈릭.webp"
          },
          {
            "id": "paint-add-0261",
            "name": "케이프 요크 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/BMW/XM-케이프 요크 그린 메탈릭.webp"
          }
        ]
      }
    ]
  },
  {
    "name": "벤츠",
    "short": "MERCEDES-BENZ",
    "market": "import",
    "ownBackground": false,
    "cars": [
      {
        "name": "A클래스 해치백",
        "detailModels": [
          {
            "name": "A 220",
            "trims": [
              "DCT"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0001",
            "name": "MANUFAKTUR 마운틴 그레이 마그노",
            "hex": "#494C4B",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/A클래스 해치백-MANUFAKTUR 마운틴 그레이 마그노.webp"
          },
          {
            "id": "paint-add-0002",
            "name": "마운틴 그레이 메탈릭",
            "hex": "#535655",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/A클래스 해치백-마운틴 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0003",
            "name": "제트 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/A클래스 해치백-제트 블랙.webp"
          },
          {
            "id": "paint-add-0004",
            "name": "코스모스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/A클래스 해치백-코스모스 블랙.webp"
          },
          {
            "id": "paint-add-0005",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/A클래스 해치백-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0006",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/A클래스 해치백-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "C클래스 아방가르드",
        "detailModels": [
          {
            "name": "C 200",
            "trims": [
              "Avantgarde"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-cclass-avantgarde-graphite-grey",
            "name": "그라파이트 그레이",
            "hex": "#646464",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-그라파이트 그레이.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-black",
            "name": "블랙",
            "hex": "#111214",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-블랙.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-selenite-grey",
            "name": "셀레나이트 그레이",
            "hex": "#666a6a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-sodalite-blue",
            "name": "소다라이트 블루",
            "hex": "#5a5e6a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-소다라이트 블루.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-polar-white",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-폴라 화이트.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-manufaktur-graphite-grey-magno",
            "name": "MANUFAKTUR 그라파이트 그레이 마그노",
            "hex": "#484848",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-MANUFAKTUR 그라파이트 그레이 마그노.webp"
          },
          {
            "id": "paint-benz-cclass-avantgarde-manufaktur-alpine-grey-solid",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#949494",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/C클래스 아방가르드-MANUFAKTUR 알파인 그레이 솔리드.webp"
          }
        ]
      },
      {
        "name": "E클래스 아방가르드",
        "detailModels": [
          {
            "name": "E 200",
            "trims": [
              "Avantgarde"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-e-avantgarde-graphite-grey",
            "name": "그라파이트 그레이",
            "hex": "#5f656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-그라파이트 그레이.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-nautic-blue",
            "name": "노틱 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-노틱 블루.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-verde-silver",
            "name": "베르데 실버",
            "hex": "#728C85",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-베르데 실버.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-velvet-brown",
            "name": "벨벳 브라운",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-벨벳 브라운.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-polar-white",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-폴라 화이트.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-manufaktur-alpine-grey",
            "name": "MANUFAKTUR 알파인 그레이",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-MANUFAKTUR 알파인 그레이.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-manufaktur-opalite-white-bright",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-benz-e-avantgarde-manufaktur-patagonia-red-bright",
            "name": "MANUFAKTUR 파타고니아 레드 브라이트",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 아방가르드-MANUFAKTUR 파타고니아 레드 브라이트.webp"
          }
        ]
      },
      {
        "name": "E클래스 익스클루시브",
        "detailModels": [
          {
            "name": "E 300 4MATIC",
            "trims": [
              "Exclusive"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-e-exclusive-graphite-grey",
            "name": "그라파이트 그레이",
            "hex": "#5f656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-그라파이트 그레이.webp"
          },
          {
            "id": "paint-benz-e-exclusive-nautic-blue",
            "name": "노틱 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-노틱 블루.webp"
          },
          {
            "id": "paint-benz-e-exclusive-verde-silver",
            "name": "베르데 실버",
            "hex": "#728C85",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-베르데 실버.webp"
          },
          {
            "id": "paint-benz-e-exclusive-velvet-brown",
            "name": "벨벳 브라운",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-벨벳 브라운.webp"
          },
          {
            "id": "paint-benz-e-exclusive-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-e-exclusive-polar-white",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-폴라 화이트.webp"
          },
          {
            "id": "paint-benz-e-exclusive-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-e-exclusive-manufaktur-alpine-grey",
            "name": "MANUFAKTUR 알파인 그레이",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-MANUFAKTUR 알파인 그레이.webp"
          },
          {
            "id": "paint-benz-e-exclusive-manufaktur-opalite-white-bright",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-benz-e-exclusive-manufaktur-patagonia-red-bright",
            "name": "MANUFAKTUR 파타고니아 레드 브라이트",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/E클래스 익스클루시브-MANUFAKTUR 파타고니아 레드 브라이트.webp"
          }
        ]
      },
      {
        "name": "S클래스",
        "detailModels": [
          {
            "name": "S 350d 4MATIC",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "S 450 4MATIC",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-sclass-graphite-grey",
            "name": "그라파이트 그레이",
            "hex": "#5f656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-그라파이트 그레이.webp"
          },
          {
            "id": "paint-benz-sclass-nautic-blue",
            "name": "노틱 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-노틱 블루.webp"
          },
          {
            "id": "paint-benz-sclass-verde-silver",
            "name": "베르데 실버",
            "hex": "#a8b3ad",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-베르데 실버.webp"
          },
          {
            "id": "paint-benz-sclass-velvet-brown",
            "name": "벨벳 브라운",
            "hex": "#755548",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-벨벳 브라운.webp"
          },
          {
            "id": "paint-benz-sclass-black",
            "name": "블랙",
            "hex": "#111214",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-블랙.webp"
          },
          {
            "id": "paint-benz-sclass-emerald-green",
            "name": "에메랄드 그린",
            "hex": "#314f43",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-에메랄드 그린.webp"
          },
          {
            "id": "paint-benz-sclass-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-sclass-warm-grey",
            "name": "웜 그레이",
            "hex": "#827f79",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-웜 그레이.webp"
          },
          {
            "id": "paint-benz-sclass-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-sclass-manufaktur-opalite-white-bright",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-benz-sclass-manufaktur-kalahari-gold",
            "name": "MANUFAKTUR 칼라하리 골드",
            "hex": "#a88a58",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-MANUFAKTUR 칼라하리 골드.webp"
          },
          {
            "id": "paint-benz-sclass-manufaktur-patagonia-red",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#8f3035",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/S클래스-MANUFAKTUR 파타고니아 레드.webp"
          }
        ]
      },
      {
        "name": "G클래스",
        "detailModels": [
          {
            "name": "G 450d 4MATIC",
            "trims": [
              "A/T",
              "Manufaktur"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-gclass-magnetite-black",
            "name": "마그네타이트 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-마그네타이트 블랙.webp"
          },
          {
            "id": "paint-benz-gclass-mojave-silver",
            "name": "모하비 실버",
            "hex": "#b1aaa0",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-모하비 실버.webp"
          },
          {
            "id": "paint-benz-gclass-brilliant-blue",
            "name": "브릴리안트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-브릴리안트 블루.webp"
          },
          {
            "id": "paint-benz-gclass-black",
            "name": "블랙",
            "hex": "#111214",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-블랙.webp"
          },
          {
            "id": "paint-benz-gclass-selenite-grey",
            "name": "셀레나이트 그레이",
            "hex": "#666a6a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-benz-gclass-sodalite-blue",
            "name": "소달라이트 블루",
            "hex": "#465b73",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-소달라이트 블루.webp"
          },
          {
            "id": "paint-benz-gclass-emerald-green",
            "name": "에메랄드 그린",
            "hex": "#314f43",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-에메랄드 그린.webp"
          },
          {
            "id": "paint-benz-gclass-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-gclass-iridium-silver",
            "name": "이리디움 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-이리디움 실버.webp"
          },
          {
            "id": "paint-benz-gclass-polar-white",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-폴라 화이트.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-night-black-magno",
            "name": "G manufaktur 나이트 블랙 마그노",
            "hex": "#242526",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-G manufaktur 나이트 블랙 마그노.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-graphite-metallic",
            "name": "MANUFAKTUR 그라파이트 메탈릭",
            "hex": "#5f656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 그라파이트 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-dark-blue-non-metallic",
            "name": "MANUFAKTUR 다크 블루 논-메탈릭",
            "hex": "#26384d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 다크 블루 논-메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-desert-sand-non-metallic",
            "name": "MANUFAKTUR 데저트 샌드 논-메탈릭",
            "hex": "#c1a77d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 데저트 샌드 논-메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-deep-green-non-metallic",
            "name": "MANUFAKTUR 딥 그린 논-메탈릭",
            "hex": "#304438",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 딥 그린 논-메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-rubellite-red-metallic",
            "name": "MANUFAKTUR 루벨라이트 레드 메탈릭",
            "hex": "#7f3439",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 루벨라이트 레드 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-vintage-blue-non-metallic",
            "name": "MANUFAKTUR 빈티지 블루 논-메탈릭",
            "hex": "#53697a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 빈티지 블루 논-메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-south-sea-blue-metallic",
            "name": "MANUFAKTUR 사우스 씨 블루 메탈릭",
            "hex": "#276c85",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 사우스 씨 블루 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-sun-yellow-non-metallic",
            "name": "MANUFAKTUR 썬 옐로우 논-메탈릭",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 썬 옐로우 논-메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-ocean-blue-metallic",
            "name": "MANUFAKTUR 오션 블루 메탈릭",
            "hex": "#2e526f",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 오션 블루 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-opalite-white-magno",
            "name": "MANUFAKTUR 오팔라이트 화이트 마그노",
            "hex": "#dddcd7",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 오팔라이트 화이트 마그노.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-opalite-white-bright",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-olive-metallic",
            "name": "MANUFAKTUR 올리브 메탈릭",
            "hex": "#686c53",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 올리브 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-indium-grey-metallic",
            "name": "MANUFAKTUR 인디움 그레이 메탈릭",
            "hex": "#797d7e",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 인디움 그레이 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-classic-grey-non-metallic",
            "name": "MANUFAKTUR 클래식 그레이 논-메탈릭",
            "hex": "#858786",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 클래식 그레이 논-메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-travertine-beige-metallic",
            "name": "MANUFAKTUR 트레벌타인 베이지 메탈릭",
            "hex": "#a9987d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 트레벌타인 베이지 메탈릭.webp"
          },
          {
            "id": "paint-benz-gclass-manufaktur-hyacinth-red-metallic",
            "name": "MANUFAKTUR 하이신스 레드 메탈릭",
            "hex": "#9a2f34",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/G클래스-MANUFAKTUR 하이신스 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "AMG SL 로드스터",
        "detailModels": [
          {
            "name": "SL 43 AMG",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0042",
            "name": "AMG 몬자 그레이 마그노",
            "hex": "#373230",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-AMG 몬자 그레이 마그노.webp"
          },
          {
            "id": "paint-add-0043",
            "name": "MANUFAKTUR 그라파이트 그레이 마그노",
            "hex": "#363938",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 그라파이트 그레이 마그노.webp"
          },
          {
            "id": "paint-add-0044",
            "name": "MANUFAKTUR 나이트 블랙 마그노",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 나이트 블랙 마그노.webp"
          },
          {
            "id": "paint-add-0045",
            "name": "MANUFAKTUR 루벨라이트 레드",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 루벨라이트 레드.webp"
          },
          {
            "id": "paint-add-0046",
            "name": "MANUFAKTUR 빈티지 블루 솔리드",
            "hex": "#6E8DA0",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 빈티지 블루 솔리드.webp"
          },
          {
            "id": "paint-add-0047",
            "name": "MANUFAKTUR 스펙트럴 블루 마그노",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 스펙트럴 블루 마그노.webp"
          },
          {
            "id": "paint-add-0048",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#4F5455",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0049",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0050",
            "name": "MANUFAKTUR 오팔라이트 화이트 마그노",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 오팔라이트 화이트 마그노.webp"
          },
          {
            "id": "paint-add-0051",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-add-0052",
            "name": "MANUFAKTUR 익스클루시브 코트 다 쥐르 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 익스클루시브 코트 다 쥐르 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0053",
            "name": "MANUFAKTUR 파타고니아 레드 브라이트",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 파타고니아 레드 브라이트.webp"
          },
          {
            "id": "paint-add-0054",
            "name": "MANUFAKTUR 하이테크 실버 마그노",
            "hex": "#97A1A9",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-MANUFAKTUR 하이테크 실버 마그노.webp"
          },
          {
            "id": "paint-add-0055",
            "name": "셀레나이트 그레이",
            "hex": "#555A5B",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-add-0056",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-스펙트럴 블루.webp"
          },
          {
            "id": "paint-add-0057",
            "name": "썬 옐로우",
            "hex": "#c7a83f",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-썬 옐로우.webp"
          },
          {
            "id": "paint-add-0058",
            "name": "아일랜드 미드 그린 마그노",
            "hex": "#476353",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-아일랜드 미드 그린 마그노.webp"
          },
          {
            "id": "paint-add-0059",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0060",
            "name": "하이테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-하이테크 실버.webp"
          },
          {
            "id": "paint-add-0061",
            "name": "하이퍼 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG SL 로드스터-하이퍼 블루.webp"
          }
        ]
      },
      {
        "name": "EQA",
        "detailModels": [
          {
            "name": "EQA 250",
            "trims": [
              "Progressive"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0062",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQA-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-add-0063",
            "name": "나이트 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQA-나이트 블랙.webp"
          },
          {
            "id": "paint-add-0064",
            "name": "마운틴 그레이",
            "hex": "#4B4D50",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQA-마운틴 그레이.webp"
          },
          {
            "id": "paint-add-0065",
            "name": "코스모스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQA-코스모스 블랙.webp"
          },
          {
            "id": "paint-add-0066",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQA-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0067",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQA-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "EQB",
        "detailModels": [
          {
            "name": "EQB 300 4MATIC",
            "trims": [
              "Progressive"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0068",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-add-0069",
            "name": "나이트 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-나이트 블랙.webp"
          },
          {
            "id": "paint-add-0070",
            "name": "마운틴 그레이",
            "hex": "#4B4D50",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-마운틴 그레이.webp"
          },
          {
            "id": "paint-add-0071",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-스펙트럴 블루.webp"
          },
          {
            "id": "paint-add-0072",
            "name": "코스모스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-코스모스 블랙.webp"
          },
          {
            "id": "paint-add-0073",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0074",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQB-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "EQE",
        "detailModels": [
          {
            "name": "EQE 350+",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0075",
            "name": "그라파이트 그레이",
            "hex": "#3A3D45",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-그라파이트 그레이.webp"
          },
          {
            "id": "paint-add-0076",
            "name": "블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-블랙.webp"
          },
          {
            "id": "paint-add-0077",
            "name": "셀레나이트 그레이",
            "hex": "#404546",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-add-0078",
            "name": "소다라이트 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-소다라이트 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0079",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0080",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0081",
            "name": "하이 테크 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQE-하이 테크 실버 메탈릭.webp"
          }
        ]
      },
      {
        "name": "EQS",
        "detailModels": [
          {
            "name": "EQS 350",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0082",
            "name": "그라파이트 그레이",
            "hex": "#454850",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-그라파이트 그레이.webp"
          },
          {
            "id": "paint-add-0083",
            "name": "노틱 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-노틱 블루.webp"
          },
          {
            "id": "paint-add-0084",
            "name": "블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-블랙.webp"
          },
          {
            "id": "paint-add-0085",
            "name": "소다라이트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-소다라이트 블루.webp"
          },
          {
            "id": "paint-add-0086",
            "name": "오닉스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-오닉스 블랙.webp"
          },
          {
            "id": "paint-add-0087",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0088",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0089",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/EQS-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "AMG GT 43 쿠페",
        "detailModels": [
          {
            "name": "AMG GT",
            "trims": [
              "43"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-amggt43-rubellite-red",
            "name": "루벨라이트 레드",
            "hex": "#2A1E1F",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-루벨라이트 레드.webp"
          },
          {
            "id": "paint-benz-amggt43-selenite-grey",
            "name": "셀레나이트 그레이",
            "hex": "#666a6a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-benz-amggt43-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-amggt43-sun-yellow",
            "name": "썬 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-썬 옐로우.webp"
          },
          {
            "id": "paint-benz-amggt43-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-amggt43-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-green-hell-magno",
            "name": "MANUFAKTUR 그린 헬 마그노",
            "hex": "#4f5b46",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 그린 헬 마그노.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-night-black-magno",
            "name": "MANUFAKTUR 나이트 블랙 마그노",
            "hex": "#242526",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 나이트 블랙 마그노.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-desert-sand",
            "name": "MANUFAKTUR 데저트 샌드",
            "hex": "#c1a77d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 데저트 샌드.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-vintage-blue",
            "name": "MANUFAKTUR 빈티지 블루",
            "hex": "#53697a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 빈티지 블루.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-spectral-blue-magno",
            "name": "MANUFAKTUR 스펙트럴 블루 마그노",
            "hex": "#2e5377",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 스펙트럴 블루 마그노.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-silicon-grey-solid",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#8a8c8d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-alpine-grey-solid",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-orange-flame",
            "name": "MANUFAKTUR 오렌지 플레임",
            "hex": "#c65f28",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 오렌지 플레임.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-opalite-white-metallic",
            "name": "MANUFAKTUR 오팔라이트 화이트 메탈릭",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 오팔라이트 화이트 메탈릭.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-copper-orange-magno",
            "name": "MANUFAKTUR 코퍼 오렌지 마그노",
            "hex": "#8d5a32",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 코퍼 오렌지 마그노.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-patagonia-red",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-hightech-silver-magno",
            "name": "MANUFAKTUR 하이테크 실버 마그노",
            "hex": "#9ea4ab",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 하이테크 실버 마그노.webp"
          },
          {
            "id": "paint-benz-amggt43-manufaktur-hyper-blue-magno",
            "name": "MANUFAKTUR 하이퍼 블루 마그노",
            "hex": "#2f5fa8",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 43-MANUFAKTUR 하이퍼 블루 마그노.webp"
          }
        ]
      },
      {
        "name": "AMG GT 55 쿠페",
        "detailModels": [
          {
            "name": "AMG GT",
            "trims": [
              "55"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-amggt55-rubellite-red",
            "name": "루벨라이트 레드",
            "hex": "#2A1E1F",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-루벨라이트 레드.webp"
          },
          {
            "id": "paint-benz-amggt55-selenite-grey",
            "name": "셀레나이트 그레이",
            "hex": "#666a6a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-benz-amggt55-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-amggt55-sun-yellow",
            "name": "썬 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-썬 옐로우.webp"
          },
          {
            "id": "paint-benz-amggt55-elbaite-green-metallic",
            "name": "엘바이트 그린 메탈릭",
            "hex": "#566c58",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-엘바이트 그린 메탈릭.webp"
          },
          {
            "id": "paint-benz-amggt55-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-amggt55-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-green-hell-magno",
            "name": "MANUFAKTUR 그린 헬 마그노",
            "hex": "#4f5b46",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 그린 헬 마그노.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-night-black-magno",
            "name": "MANUFAKTUR 나이트 블랙 마그노",
            "hex": "#242526",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 나이트 블랙 마그노.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-desert-sand",
            "name": "MANUFAKTUR 데저트 샌드",
            "hex": "#c1a77d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 데저트 샌드.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-vintage-blue",
            "name": "MANUFAKTUR 빈티지 블루",
            "hex": "#53697a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 빈티지 블루.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-spectral-blue-magno",
            "name": "MANUFAKTUR 스펙트럴 블루 마그노",
            "hex": "#2e5377",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 스펙트럴 블루 마그노.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-silicon-grey-solid",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#8a8c8d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-alpine-grey-solid",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-orange-flame",
            "name": "MANUFAKTUR 오렌지 플레임",
            "hex": "#c65f28",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 오렌지 플레임.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-opalite-white-metallic",
            "name": "MANUFAKTUR 오팔라이트 화이트 메탈릭",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 오팔라이트 화이트 메탈릭.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-copper-orange-magno",
            "name": "MANUFAKTUR 코퍼 오렌지 마그노",
            "hex": "#8d5a32",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 코퍼 오렌지 마그노.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-patagonia-red",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-hightech-silver-magno",
            "name": "MANUFAKTUR 하이테크 실버 마그노",
            "hex": "#9ea4ab",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 하이테크 실버 마그노.webp"
          },
          {
            "id": "paint-benz-amggt55-manufaktur-hyper-blue-magno",
            "name": "MANUFAKTUR 하이퍼 블루 마그노",
            "hex": "#2f5fa8",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 55-MANUFAKTUR 하이퍼 블루 마그노.webp"
          }
        ]
      },
      {
        "name": "AMG GT 63 S E 쿠페",
        "detailModels": [
          {
            "name": "AMG GT",
            "trims": [
              "63 S E Performance"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-amggt63se-rubellite-red",
            "name": "루벨라이트 레드",
            "hex": "#2A1E1F",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-루벨라이트 레드.webp"
          },
          {
            "id": "paint-benz-amggt63se-selenite-grey",
            "name": "셀레나이트 그레이",
            "hex": "#666a6a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-benz-amggt63se-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-amggt63se-sun-yellow",
            "name": "썬 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-썬 옐로우.webp"
          },
          {
            "id": "paint-benz-amggt63se-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-amggt63se-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-green-hell-magno",
            "name": "MANUFAKTUR 그린 헬 마그노",
            "hex": "#4f5b46",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 그린 헬 마그노.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-night-black-magno",
            "name": "MANUFAKTUR 나이트 블랙 마그노",
            "hex": "#242526",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 나이트 블랙 마그노.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-desert-sand",
            "name": "MANUFAKTUR 데저트 샌드",
            "hex": "#c1a77d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 데저트 샌드.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-vintage-blue",
            "name": "MANUFAKTUR 빈티지 블루",
            "hex": "#53697a",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 빈티지 블루.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-spectral-blue-magno",
            "name": "MANUFAKTUR 스펙트럴 블루 마그노",
            "hex": "#2e5377",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 스펙트럴 블루 마그노.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-silicon-grey-solid",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#8a8c8d",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-alpine-grey-solid",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-orange-flame",
            "name": "MANUFAKTUR 오렌지 플레임",
            "hex": "#c65f28",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 오렌지 플레임.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-opalite-white-magno",
            "name": "MANUFAKTUR 오팔라이트 화이트 마그노",
            "hex": "#dddcd7",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 오팔라이트 화이트 마그노.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-opalite-white-metallic",
            "name": "MANUFAKTUR 오팔라이트 화이트 메탈릭",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 오팔라이트 화이트 메탈릭.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-copper-orange-magno",
            "name": "MANUFAKTUR 코퍼 오렌지 마그노",
            "hex": "#8d5a32",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 코퍼 오렌지 마그노.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-patagonia-red",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-hightech-silver-magno",
            "name": "MANUFAKTUR 하이테크 실버 마그노",
            "hex": "#9ea4ab",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 하이테크 실버 마그노.webp"
          },
          {
            "id": "paint-benz-amggt63se-manufaktur-hyper-blue-magno",
            "name": "MANUFAKTUR 하이퍼 블루 마그노",
            "hex": "#2f5fa8",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/AMG GT 63 S E Performance-MANUFAKTUR 하이퍼 블루 마그노.webp"
          }
        ]
      },
      {
        "name": "CLA",
        "detailModels": [
          {
            "name": "CLA 250 4MATIC",
            "trims": [
              "AMG Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0110",
            "name": "코스모스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLA AMG GT 쿠페-코스모스 블랙.webp"
          }
        ]
      },
      {
        "name": "CLE AMG 카브리올레",
        "detailModels": [
          {
            "name": "CLE 200",
            "trims": [
              "AMG Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-cle-amg-cabriolet-spectral-blue-v2",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-sun-yellow-v2",
            "name": "썬 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-썬 옐로우.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-obsidian-black-v2",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-manufaktur-graphite-grey-magno-v2",
            "name": "MANUFAKTUR 그라파이트 그레이 마그노",
            "hex": "#4f5254",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-MANUFAKTUR 그라파이트 그레이 마그노.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-manufaktur-spectral-blue-magno-v2",
            "name": "MANUFAKTUR 스펙트럴 블루 마그노",
            "hex": "#2e5377",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-MANUFAKTUR 스펙트럴 블루 마그노.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-manufaktur-alpine-grey-v2",
            "name": "MANUFAKTUR 알파인 그레이",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-MANUFAKTUR 알파인 그레이.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-manufaktur-opalite-white-v2",
            "name": "MANUFAKTUR 오팔라이트 화이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-MANUFAKTUR 오팔라이트 화이트.webp"
          },
          {
            "id": "paint-benz-cle-amg-cabriolet-manufaktur-patagonia-red-bright-v2",
            "name": "MANUFAKTUR 파타고니아 레드 브라이트",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 카브리올레-MANUFAKTUR 파타고니아 레드 브라이트.webp"
          }
        ]
      },
      {
        "name": "CLE AMG 쿠페",
        "detailModels": [
          {
            "name": "CLE 200",
            "trims": [
              "AMG Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-cle-amg-coupe-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-sun-yellow",
            "name": "썬 옐로우",
            "hex": "#d5aa39",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-썬 옐로우.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-manufaktur-graphite-grey-magno",
            "name": "MANUFAKTUR 그라파이트 그레이 마그노",
            "hex": "#4f5254",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-MANUFAKTUR 그라파이트 그레이 마그노.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-manufaktur-spectral-blue-magno",
            "name": "MANUFAKTUR 스펙트럴 블루 마그노",
            "hex": "#2e5377",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-MANUFAKTUR 스펙트럴 블루 마그노.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-manufaktur-alpine-grey",
            "name": "MANUFAKTUR 알파인 그레이",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-MANUFAKTUR 알파인 그레이.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-manufaktur-opalite-white",
            "name": "MANUFAKTUR 오팔라이트 화이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-MANUFAKTUR 오팔라이트 화이트.webp"
          },
          {
            "id": "paint-benz-cle-amg-coupe-manufaktur-patagonia-red-bright",
            "name": "MANUFAKTUR 파타고니아 레드 브라이트",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/CLE AMG 쿠페-MANUFAKTUR 파타고니아 레드 브라이트.webp"
          }
        ]
      },
      {
        "name": "GLA",
        "detailModels": [
          {
            "name": "GLA 250 4MATIC",
            "trims": [
              "DCT"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0111",
            "name": "마운틴 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLA-마운틴 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0112",
            "name": "제트 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLA-제트 블랙.webp"
          },
          {
            "id": "paint-add-0113",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLA-폴라 화이트.webp"
          }
        ]
      },
      {
        "name": "GLB",
        "detailModels": [
          {
            "name": "GLB 250 4MATIC",
            "trims": [
              "DCT"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0114",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-add-0115",
            "name": "나이트 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-나이트 블랙.webp"
          },
          {
            "id": "paint-add-0116",
            "name": "마운틴 그레이",
            "hex": "#737675",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-마운틴 그레이.webp"
          },
          {
            "id": "paint-add-0117",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-스펙트럴 블루.webp"
          },
          {
            "id": "paint-add-0118",
            "name": "코스모스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-코스모스 블랙.webp"
          },
          {
            "id": "paint-add-0119",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0120",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLB-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "GLC",
        "detailModels": [
          {
            "name": "GLC 300 4MATIC",
            "trims": [
              "Avantgarde"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-glc-graphite-grey",
            "name": "그라파이트 그레이",
            "hex": "#5f656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-그라파이트 그레이.webp"
          },
          {
            "id": "paint-benz-glc-verde-silver",
            "name": "베르데 실버",
            "hex": "#8AA6A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-베르데 실버.webp"
          },
          {
            "id": "paint-benz-glc-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-glc-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-glc-polar-white",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-폴라 화이트.webp"
          },
          {
            "id": "paint-benz-glc-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-glc-manufaktur-graphite-grey-magno",
            "name": "MANUFAKTUR 그라파이트 그레이 마그노",
            "hex": "#4f5254",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-MANUFAKTUR 그라파이트 그레이 마그노.webp"
          },
          {
            "id": "paint-benz-glc-manufaktur-alpine-grey-solid",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-glc-manufaktur-opalite-white-bright",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-benz-glc-manufaktur-patagonia-red-metallic",
            "name": "MANUFAKTUR 파타고니아 레드 메탈릭",
            "hex": "#8f3035",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC-MANUFAKTUR 파타고니아 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "GLC 쿠페",
        "detailModels": [
          {
            "name": "GLC 300 4MATIC",
            "trims": [
              "Avantgarde"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-benz-glc-coupe-avantgarde-graphite-grey",
            "name": "그라파이트 그레이",
            "hex": "#5f656b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-그라파이트 그레이.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-verde-silver",
            "name": "베르데 실버",
            "hex": "#8AA6A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-베르데 실버.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-spectral-blue",
            "name": "스펙트럴 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-스펙트럴 블루.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-obsidian-black",
            "name": "옵시디안 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-옵시디안 블랙.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-polar-white",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-폴라 화이트.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-high-tech-silver",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-하이 테크 실버.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-manufaktur-graphite-grey-magno",
            "name": "MANUFAKTUR 그라파이트 그레이 마그노",
            "hex": "#4f5254",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-MANUFAKTUR 그라파이트 그레이 마그노.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-manufaktur-alpine-grey-solid",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#929393",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-manufaktur-opalite-white-bright",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#ececea",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-benz-glc-coupe-avantgarde-manufaktur-patagonia-red-metallic",
            "name": "MANUFAKTUR 파타고니아 레드 메탈릭",
            "hex": "#8f3035",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLC 쿠페-MANUFAKTUR 파타고니아 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "GLE",
        "detailModels": [
          {
            "name": "GLE300d 4MATIC",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "GLE350d 4MATIC",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "GLE450d 4MATIC",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0121",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#585C5D",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0122",
            "name": "MANUFAKTUR 아일랜드 그린",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-MANUFAKTUR 아일랜드 그린.webp"
          },
          {
            "id": "paint-add-0123",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0124",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-add-0125",
            "name": "MANUFAKTUR 코트다쥐르 라이트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-MANUFAKTUR 코트다쥐르 라이트 블루.webp"
          },
          {
            "id": "paint-add-0126",
            "name": "셀라나이트 그레이",
            "hex": "#5C5E5D",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-셀라나이트 그레이.webp"
          },
          {
            "id": "paint-add-0127",
            "name": "소달라이트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-소달라이트 블루.webp"
          },
          {
            "id": "paint-add-0128",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0129",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0130",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLE-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "GLS",
        "detailModels": [
          {
            "name": "GLS 450 4MATIC",
            "trims": [
              "AMG Line Premium"
            ]
          },
          {
            "name": "GLS 450d 4MATIC",
            "trims": [
              "AMG Line Premium"
            ]
          },
          {
            "name": "GLS 4580 4MATIC",
            "trims": [
              "AMG Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0131",
            "name": "셀레나이트 그레이",
            "hex": "#4F5354",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLS-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-add-0132",
            "name": "소다라이트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLS-소다라이트 블루.webp"
          },
          {
            "id": "paint-add-0133",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLS-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0134",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLS-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0135",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/GLS-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "마이바흐 S클래스",
        "detailModels": [
          {
            "name": "S 580 4MATIC",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "S 680 4MATIC",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0136",
            "name": "MANUFAKTUR 그라파이트 그레이",
            "hex": "#535959",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 그라파이트 그레이.webp"
          },
          {
            "id": "paint-add-0137",
            "name": "MANUFAKTUR 나이트 블랙 마그노",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 나이트 블랙 마그노.webp"
          },
          {
            "id": "paint-add-0138",
            "name": "MANUFAKTUR 미스틱 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 미스틱 블루.webp"
          },
          {
            "id": "paint-add-0139",
            "name": "MANUFAKTUR 베르데 실버 마그노",
            "hex": "#415356",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 베르데 실버 마그노.webp"
          },
          {
            "id": "paint-add-0140",
            "name": "MANUFAKTUR 빈티지 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 빈티지 블루.webp"
          },
          {
            "id": "paint-add-0141",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#535A5A",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0142",
            "name": "MANUFAKTUR 오팔라이트 화이트 마그노",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 오팔라이트 화이트 마그노.webp"
          },
          {
            "id": "paint-add-0143",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-add-0144",
            "name": "MANUFAKTUR 올리브 메탈릭",
            "hex": "#4A573B",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 올리브 메탈릭.webp"
          },
          {
            "id": "paint-add-0145",
            "name": "MANUFAKTUR 칼라하리 골드 마그노",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 칼라하리 골드 마그노.webp"
          },
          {
            "id": "paint-add-0146",
            "name": "MANUFAKTUR 칼라하리 골드",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 칼라하리 골드.webp"
          },
          {
            "id": "paint-add-0147",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-add-0148",
            "name": "그라파이트 그레이",
            "hex": "#262A29",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-그라파이트 그레이.webp"
          },
          {
            "id": "paint-add-0149",
            "name": "노틱 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-노틱 블루.webp"
          },
          {
            "id": "paint-add-0150",
            "name": "베르데 실버",
            "hex": "#405658",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-베르데 실버.webp"
          },
          {
            "id": "paint-add-0151",
            "name": "벨벳 브라운",
            "hex": "#745646",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-벨벳 브라운.webp"
          },
          {
            "id": "paint-add-0152",
            "name": "블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-블랙.webp"
          },
          {
            "id": "paint-add-0153",
            "name": "에메랄드 그린",
            "hex": "#1D2929",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-에메랄드 그린.webp"
          },
          {
            "id": "paint-add-0154",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0155",
            "name": "웜 그레이",
            "hex": "#4A4846",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-웜 그레이.webp"
          },
          {
            "id": "paint-add-0156",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 S클래스-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "마이바흐 GLS",
        "detailModels": [
          {
            "name": "GLS 600 4MATIC",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0157",
            "name": "MANUFAKTUR 실리콘 그레이 솔리드",
            "hex": "#616665",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-MANUFAKTUR 실리콘 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0158",
            "name": "MANUFAKTUR 알파인 그레이 솔리드",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-MANUFAKTUR 알파인 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0159",
            "name": "MANUFAKTUR 오팔라이트 화이트 브라이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-MANUFAKTUR 오팔라이트 화이트 브라이트.webp"
          },
          {
            "id": "paint-add-0160",
            "name": "MANUFAKTUR 코트다쥐르 라이트 블루",
            "hex": "#7C8A97",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-MANUFAKTUR 코트다쥐르 라이트 블루.webp"
          },
          {
            "id": "paint-add-0161",
            "name": "셀레나이트 그레이",
            "hex": "#737778",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-add-0162",
            "name": "소다라이트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-소다라이트 블루.webp"
          },
          {
            "id": "paint-add-0163",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0164",
            "name": "하이 테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 GLS-하이 테크 실버.webp"
          }
        ]
      },
      {
        "name": "마이바흐 SL 모노그램 시리즈",
        "detailModels": [
          {
            "name": "SL 680 Monogram Series",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0165",
            "name": "MANUFAKTUR 가넷 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 SL 모노그램-MANUFAKTUR 가넷 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "마이바흐 EQS",
        "detailModels": [
          {
            "name": "EQS 680",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0166",
            "name": "MANUFAKTUR 알파일 그레이 솔리드",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-MANUFAKTUR 알파일 그레이 솔리드.webp"
          },
          {
            "id": "paint-add-0167",
            "name": "MANUFAKTUR 오팔라이트 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-MANUFAKTUR 오팔라이트 화이트.webp"
          },
          {
            "id": "paint-add-0168",
            "name": "MANUFAKTUR 파타고니아 레드",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-MANUFAKTUR 파타고니아 레드.webp"
          },
          {
            "id": "paint-add-0169",
            "name": "마이바흐 투톤 페인트, 벨벳 브라운&오닉스 블랙",
            "hex": "#745646",
            "hex2": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-마이바흐 투톤 페인트, 벨벳 브라운&오닉스 블랙.webp"
          },
          {
            "id": "paint-add-0170",
            "name": "마이바흐 투톤 페인트, 옵시디안 블랙&MANUFAKTUR 칼라하리 골드",
            "hex": "#17191c",
            "hex2": "#9b8560",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-마이바흐 투톤 페인트, 옵시디안 블랙&MANUFAKTUR 칼라하리 골드.webp"
          },
          {
            "id": "paint-add-0171",
            "name": "마이바흐 투톤 페인트, 옵시디안 블랙&모하비 실버",
            "hex": "#17191c",
            "hex2": "#a9a7a6",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-마이바흐 투톤 페인트, 옵시디안 블랙&모하비 실버.webp"
          },
          {
            "id": "paint-add-0172",
            "name": "마이바흐 투톤 페인트, 옵시디안 블랙&설레나이트 그레이",
            "hex": "#17191c",
            "hex2": "#52585b",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-마이바흐 투톤 페인트, 옵시디안 블랙&설레나이트 그레이.webp"
          },
          {
            "id": "paint-add-0173",
            "name": "마이바흐 투톤 페인트, 하이테크 실버&노틱 블루",
            "hex": "#b9bec5",
            "hex2": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-마이바흐 투톤 페인트, 하이테크 실버&노틱 블루.webp"
          },
          {
            "id": "paint-add-0174",
            "name": "마이바흐 투톤 페인트, 하이테크 실버&옵시디안 블랙",
            "hex": "#b9bec5",
            "hex2": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-마이바흐 투톤 페인트, 하이테크 실버&옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0175",
            "name": "벨벳 브라운",
            "hex": "#745646",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-벨벳 브라운.webp"
          },
          {
            "id": "paint-add-0176",
            "name": "블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-블랙.webp"
          },
          {
            "id": "paint-add-0177",
            "name": "셀레나이트 그레이",
            "hex": "#52585B",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-셀레나이트 그레이.webp"
          },
          {
            "id": "paint-add-0178",
            "name": "소다라이트 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-소다라이트 블루.webp"
          },
          {
            "id": "paint-add-0179",
            "name": "옵시디안 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-옵시디안 블랙.webp"
          },
          {
            "id": "paint-add-0180",
            "name": "폴라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-폴라 화이트.webp"
          },
          {
            "id": "paint-add-0181",
            "name": "하이테크 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/벤츠/마이바흐 EQS-하이테크 실버.webp"
          }
        ]
      }
    ]
  },
  {
    "name": "아우디",
    "short": "AUDI",
    "market": "import",
    "ownBackground": true,
    "cars": [
      {
        "name": "A3",
        "detailModels": [
          {
            "name": "40 TFSI Quattro",
            "trims": [
              "Premium S Tronic"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0262",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0263",
            "name": "나바라 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-나바라 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0264",
            "name": "디스트릭트 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-디스트릭트 그린 메탈릭.webp"
          },
          {
            "id": "paint-add-0265",
            "name": "맨하탄 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-맨하탄 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0266",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0267",
            "name": "브릴리언트 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-브릴리언트 블랙.webp"
          },
          {
            "id": "paint-add-0268",
            "name": "아르코나 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-아르코나 화이트.webp"
          },
          {
            "id": "paint-add-0269",
            "name": "애로우 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-애로우 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0270",
            "name": "프로그레시브 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A3-프로그레시브 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "A5",
        "detailModels": [
          {
            "name": "40 TFSI Quattro",
            "trims": [
              "Advanced"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-273",
            "name": "그레나딘 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-그레나딘 레드 메탈릭.webp"
          },
          {
            "id": "paint-274",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-275",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-276",
            "name": "미토스 블랙 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-277",
            "name": "아르코나 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-아르코나 화이트.webp"
          },
          {
            "id": "paint-278",
            "name": "아스카리 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-아스카리 블루 메탈릭.webp"
          },
          {
            "id": "paint-279",
            "name": "크로노스 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-크로노스 그레이 메탈릭.webp"
          },
          {
            "id": "paint-280",
            "name": "퍼머먼트 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-퍼머먼트 블루 메탈릭.webp"
          },
          {
            "id": "paint-281",
            "name": "플로렛 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-플로렛 실버 메탈릭.webp"
          },
          {
            "id": "paint-282",
            "name": "호라이즌 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A5-호라이즌 블루 메탈릭.webp"
          }
        ]
      },
      {
        "name": "A6",
        "detailModels": [
          {
            "name": "45 TFSI Quattro",
            "trims": [
              "Advanced"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-283",
            "name": "그레나딘 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-그레나딘 레드 메탈릭.webp"
          },
          {
            "id": "paint-284",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-285",
            "name": "미드나이트 그린 메탈릭",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-미드나이트 그린 메탈릭.webp"
          },
          {
            "id": "paint-286",
            "name": "미토스 블랙 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-287",
            "name": "아르코나 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-아르코나 화이트.webp"
          },
          {
            "id": "paint-288",
            "name": "크로노스 그레이 메탈릭",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-크로노스 그레이 메탈릭.webp"
          },
          {
            "id": "paint-289",
            "name": "퍼머먼트 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-퍼머먼트 블루 메탈릭.webp"
          },
          {
            "id": "paint-290",
            "name": "플로렛 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/A6-플로렛 실버 메탈릭.webp"
          }
        ]
      },
      {
        "name": "Q3",
        "detailModels": [
          {
            "name": "2.0 TFSI Quattro",
            "trims": [
              "S-Line"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0271",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0272",
            "name": "나바라 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-나바라 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0273",
            "name": "말펠로 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-말펠로 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0274",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0275",
            "name": "세이지 그린 메탈릭",
            "hex": "#6F898D",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-세이지 그린 메탈릭.webp"
          },
          {
            "id": "paint-add-0276",
            "name": "아르코나 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-아르코나 화이트.webp"
          },
          {
            "id": "paint-add-0277",
            "name": "애로우 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-애로우 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0278",
            "name": "탐보라 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-탐보라 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0279",
            "name": "프로그레시브 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q3-프로그레시브 레드 메탈릭.webp"
          }
        ]
      },
      {
        "name": "Q4 e-tron",
        "detailModels": [
          {
            "name": "45",
            "trims": [
              "A/T",
              "Premium"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0280",
            "name": "가이저 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-가이저 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0281",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0282",
            "name": "나바라 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-나바라 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0283",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0284",
            "name": "오로라 바이올렛 메탈릭",
            "hex": "#6f6085",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-오로라 바이올렛 메탈릭.webp"
          },
          {
            "id": "paint-add-0285",
            "name": "타이푼 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-타이푼 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0286",
            "name": "페블 그레이",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-페블 그레이.webp"
          },
          {
            "id": "paint-add-0287",
            "name": "플로렛 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q4 e-tron-플로렛 실버 메탈릭.webp"
          }
        ]
      },
      {
        "name": "Q5",
        "detailModels": [
          {
            "name": "40 TFSI Quattro",
            "trims": [
              "Advanced"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-291",
            "name": "그레나딘 레드 메탈릭",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-그레나딘 레드 메탈릭.webp"
          },
          {
            "id": "paint-292",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-293",
            "name": "나바라 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-나바라 블루 메탈릭.webp"
          },
          {
            "id": "paint-294",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-295",
            "name": "디스트릭트 그린 메탈릭",
            "hex": "#476454",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-디스트릭트 그린 메탈릭.webp"
          },
          {
            "id": "paint-296",
            "name": "미토스 블랙 메탈릭",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-297",
            "name": "사키르 골드 메탈릭",
            "hex": "#9da5ae",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-사키르 골드 메탈릭.webp"
          },
          {
            "id": "paint-298",
            "name": "아르코나 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-아르코나 화이트.webp"
          },
          {
            "id": "paint-299",
            "name": "울트라 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-울트라 블루 메탈릭.webp"
          },
          {
            "id": "paint-300",
            "name": "플로렛 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q5-플로렛 실버 메탈릭.webp"
          }
        ]
      },
      {
        "name": "Q6 e-tron",
        "detailModels": [
          {
            "name": "EV 100kWh Quattro",
            "trims": [
              "Premium"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0288",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q6 e-tron-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0289",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q6 e-tron-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0290",
            "name": "마그넷 그레이",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q6 e-tron-마그넷 그레이.webp"
          },
          {
            "id": "paint-add-0291",
            "name": "맨하탄 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q6 e-tron-맨하탄 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0292",
            "name": "아스카리 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q6 e-tron-아스카리 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0293",
            "name": "플라즈마 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q6 e-tron-플라즈마 블루 메탈릭.webp"
          }
        ]
      },
      {
        "name": "Q7",
        "detailModels": [
          {
            "name": "50 TDI Quattro",
            "trims": [
              "A/T",
              "Premium"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0294",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0295",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0296",
            "name": "비쿠냐 베이지 메탈릭",
            "hex": "#b9aa8e",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-비쿠냐 베이지 메탈릭.webp"
          },
          {
            "id": "paint-add-0297",
            "name": "사무라이 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-사무라이 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0298",
            "name": "사키르 골드 메탈릭",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-사키르 골드 메탈릭.webp"
          },
          {
            "id": "paint-add-0299",
            "name": "새틀라이트 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-새틀라이트 실버 메탈릭.webp"
          },
          {
            "id": "paint-add-0300",
            "name": "웨이토모 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-웨이토모 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0301",
            "name": "카라라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-카라라 화이트.webp"
          },
          {
            "id": "paint-add-0302",
            "name": "타마린드 브라운 메탈릭",
            "hex": "#745646",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q7-타마린드 브라운 메탈릭.webp"
          }
        ]
      },
      {
        "name": "SQ7",
        "detailModels": [
          {
            "name": "4.0 TFSI Quattro",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0303",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0304",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0305",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0306",
            "name": "사키르 골드 메탈릭",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-사키르 골드 메탈릭.webp"
          },
          {
            "id": "paint-add-0307",
            "name": "새틀라이트 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-새틀라이트 실버 메탈릭.webp"
          },
          {
            "id": "paint-add-0308",
            "name": "아스카리 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-아스카리 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0309",
            "name": "웨이토모 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-웨이토모 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0310",
            "name": "칠리 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-칠리 레드 메탈릭.webp"
          },
          {
            "id": "paint-add-0311",
            "name": "카라라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/SQ7-카라라 화이트.webp"
          }
        ]
      },
      {
        "name": "Q8",
        "detailModels": [
          {
            "name": "50 TDI Quattro",
            "trims": [
              "A/T",
              "Premium"
            ]
          },
          {
            "name": "55 TFSI Quattro",
            "trims": [
              "A/T",
              "Premium"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0312",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0313",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0314",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0315",
            "name": "사키르 골드 메탈릭",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-사키르 골드 메탈릭.webp"
          },
          {
            "id": "paint-add-0316",
            "name": "새틀라이트 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-새틀라이트 실버 메탈릭.webp"
          },
          {
            "id": "paint-add-0317",
            "name": "아스카리 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-아스카리 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0318",
            "name": "웨이토모 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-웨이토모 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0319",
            "name": "칠리 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-칠리 레드 메탈릭.webp"
          },
          {
            "id": "paint-add-0320",
            "name": "카라라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/Q8-카라라 화이트.webp"
          }
        ]
      },
      {
        "name": "RS Q8",
        "detailModels": [
          {
            "name": "4.0 TFSI Quattro",
            "trims": [
              "Performance"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0321",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-add-0322",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0323",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0324",
            "name": "사키르 골드 메탈릭",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-사키르 골드 메탈릭.webp"
          },
          {
            "id": "paint-add-0325",
            "name": "새틀라이트 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-새틀라이트 실버 메탈릭.webp"
          },
          {
            "id": "paint-add-0326",
            "name": "아스카리 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-아스카리 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0327",
            "name": "웨이토모 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-웨이토모 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0328",
            "name": "칠리 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-칠리 레드 메탈릭.webp"
          },
          {
            "id": "paint-add-0329",
            "name": "카라라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/RS Q8 performance-카라라 화이트.webp"
          }
        ]
      },
      {
        "name": "e-tron",
        "detailModels": [
          {
            "name": "50 Quattro",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "55 Quattro",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0330",
            "name": "데이토나 그레이 펄 이펙트",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-데이토나 그레이 펄 이펙트.webp"
          },
          {
            "id": "paint-add-0331",
            "name": "미토스 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-미토스 블랙 메탈릭.webp"
          },
          {
            "id": "paint-add-0332",
            "name": "아스카리 블루 메탈릭",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-아스카리 블루 메탈릭.webp"
          },
          {
            "id": "paint-add-0333",
            "name": "카라라 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-카라라 화이트.webp"
          },
          {
            "id": "paint-add-0334",
            "name": "케모라 그레이 메탈릭",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-케모라 그레이 메탈릭.webp"
          },
          {
            "id": "paint-add-0335",
            "name": "프로그레시브 레드 메탈릭",
            "hex": "#9b3038",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-프로그레시브 레드 메탈릭.webp"
          },
          {
            "id": "paint-add-0336",
            "name": "플로렛 실버 메탈릭",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/아우디/S e-tron GT-플로렛 실버 메탈릭.webp"
          }
        ]
      }
    ]
  },
  {
    "name": "볼보",
    "short": "VOLVO",
    "market": "import",
    "ownBackground": false,
    "cars": [
      {
        "name": "XC40 하이브리드",
        "detailModels": [
          {
            "name": "B4 AWD",
            "trims": [
              "Plus Bright",
              "Ultra Bright",
              "Ultra Dark"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0355",
            "name": "데님 블루",
            "hex": "#687077",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC40-데님 블루.webp"
          },
          {
            "id": "paint-add-0357",
            "name": "오닉스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC40-오닉스 블랙.webp"
          },
          {
            "id": "paint-add-0358",
            "name": "오로라 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC40-오로라 실버.webp"
          },
          {
            "id": "paint-add-0359",
            "name": "크리스탈 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC40-크리스탈 화이트.webp"
          },
          {
            "id": "paint-add-0360",
            "name": "클라우드 블루",
            "hex": "#B9C0C9",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC40-클라우드 블루.webp"
          }
        ]
      },
      {
        "name": "XC60 하이브리드",
        "detailModels": [
          {
            "name": "T8 AWD",
            "trims": [
              "Ultra Bright"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-249",
            "name": "데님 블루",
            "hex": "#687077",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-데님 블루.webp"
          },
          {
            "id": "paint-250",
            "name": "멀베리 레드",
            "hex": "#716464",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-멀베리 레드.webp"
          },
          {
            "id": "paint-251",
            "name": "베이퍼 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-베이퍼 그레이.webp"
          },
          {
            "id": "paint-252",
            "name": "오닉스 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-오닉스 블랙.webp"
          },
          {
            "id": "paint-253",
            "name": "오로라 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-오로라 실버.webp"
          },
          {
            "id": "paint-254",
            "name": "크리스탈 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-크리스탈 화이트.webp"
          },
          {
            "id": "paint-255",
            "name": "포레스트 레이크",
            "hex": "#666F6F",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC60-포레스트 레이크.webp"
          }
        ]
      },
      {
        "name": "XC90 하이브리드",
        "detailModels": [
          {
            "name": "T8 AWD",
            "trims": [
              "Ultra Bright",
              "Black Edition",
              "Ultra Dark"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-256",
            "name": "데님 블루",
            "hex": "#687077",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-데님 블루.webp"
          },
          {
            "id": "paint-257",
            "name": "멀베리 레드",
            "hex": "#716464",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-멀베리 레드.webp"
          },
          {
            "id": "paint-258",
            "name": "베이퍼 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-베이퍼 그레이.webp"
          },
          {
            "id": "paint-259",
            "name": "브라이트 더스크",
            "hex": "#D4D2D1",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-브라이트 더스크.webp"
          },
          {
            "id": "paint-260",
            "name": "오닉스 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-오닉스 블랙.webp"
          },
          {
            "id": "paint-261",
            "name": "오로라 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-오로라 실버.webp"
          },
          {
            "id": "paint-262",
            "name": "크리스탈 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/XC90-크리스탈 화이트.webp"
          }
        ]
      },
      {
        "name": "S90",
        "detailModels": [
          {
            "name": "B5",
            "trims": [
              "Plus Bright",
              "Ultra Bright",
              "Ultra Dark"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0337",
            "name": "데님 블루",
            "hex": "#687077",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/S90-데님 블루.webp"
          },
          {
            "id": "paint-add-0338",
            "name": "멀베리 레드",
            "hex": "#716464",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/S90-멀베리 레드.webp"
          },
          {
            "id": "paint-add-0339",
            "name": "베이퍼 그레이",
            "hex": "#A9A7A6",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/S90-베이퍼 그레이.webp"
          },
          {
            "id": "paint-add-0340",
            "name": "브라이트 더스크",
            "hex": "#D4D2D1",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/S90-브라이트 더스크.webp"
          },
          {
            "id": "paint-add-0341",
            "name": "오닉스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/S90-오닉스 블랙.webp"
          },
          {
            "id": "paint-add-0342",
            "name": "크리스탈 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/S90-크리스탈 화이트.webp"
          }
        ]
      },
      {
        "name": "EX30",
        "detailModels": [
          {
            "name": "Single Motor Extended Range",
            "trims": [
              "Core",
              "Ultra"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0343",
            "name": "베이퍼 그레이",
            "hex": "#929697",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX30-베이퍼 그레이.webp"
          },
          {
            "id": "paint-add-0344",
            "name": "오닉스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX30-오닉스 블랙.webp"
          },
          {
            "id": "paint-add-0345",
            "name": "크리스탈 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX30-크리스탈 화이트.webp"
          },
          {
            "id": "paint-add-0346",
            "name": "클라우드 블루",
            "hex": "#C9CFD6",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX30-클라우드 블루.webp"
          }
        ]
      },
      {
        "name": "EX90",
        "detailModels": [
          {
            "name": "Twin Motor",
            "trims": [
              "Plus (7-Seat)",
              "Ultra (6-Seat)",
              "Ultra (7-Seat)"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-add-0347",
            "name": "데님 블루",
            "hex": "#687077",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-데님 블루.webp"
          },
          {
            "id": "paint-add-0348",
            "name": "멀베리 레드",
            "hex": "#716464",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-멀베리 레드.webp"
          },
          {
            "id": "paint-add-0349",
            "name": "베이퍼 그레이",
            "hex": "#929697",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-베이퍼 그레이.webp"
          },
          {
            "id": "paint-add-0350",
            "name": "샌드 듄",
            "hex": "#ACA59B",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-샌드 듄.webp"
          },
          {
            "id": "paint-add-0351",
            "name": "오닉스 블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-오닉스 블랙.webp"
          },
          {
            "id": "paint-add-0352",
            "name": "오로라 실버",
            "hex": "#CECED0",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-오로라 실버.webp"
          },
          {
            "id": "paint-add-0353",
            "name": "크리스탈 화이트",
            "hex": "#EEF0F0",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-크리스탈 화이트.webp"
          },
          {
            "id": "paint-add-0354",
            "name": "포레스트 레이크",
            "hex": "#8B9191",
            "border": "#cfd5dc",
            "image": "images/vehicles/볼보/EX90-포레스트 레이크.webp"
          }
        ]
      }
    ]
  },
  {
    "name": "테슬라",
    "short": "TESLA",
    "market": "import",
    "ownBackground": false,
    "cars": [
      {
        "name": "모델3",
        "detailModels": [
          {
            "name": "standard RWD",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "Premium Long Range RWD",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "Performance AWD",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-301",
            "name": "다이아몬드 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델3-다이아몬드 블랙.webp"
          },
          {
            "id": "paint-302",
            "name": "스텔스 그레이",
            "hex": "#5B5A5F",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델3-스텔스 그레이.webp"
          },
          {
            "id": "paint-303",
            "name": "펄 화이트 멀티코트",
            "hex": "#F2F4F8",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델3-펄 화이트 멀티코트.webp"
          }
        ]
      },
      {
        "name": "모델Y",
        "detailModels": [
          {
            "name": "Premium RWD",
            "trims": [
              "A/T"
            ]
          },
          {
            "name": "Premium Long Range AWD",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-310",
            "name": "글레이셔 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y-글레이셔 블루.webp"
          },
          {
            "id": "paint-311",
            "name": "다이아몬드 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y-다이아몬드 블랙.webp"
          },
          {
            "id": "paint-312",
            "name": "스텔스 그레이",
            "hex": "#494954",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y-스텔스 그레이.webp"
          },
          {
            "id": "paint-313",
            "name": "울트라 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y-울트라 레드.webp"
          },
          {
            "id": "paint-314",
            "name": "퀵실버",
            "hex": "#5B5A5E",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y-퀵실버.webp"
          },
          {
            "id": "paint-315",
            "name": "펄 화이트 멀티코트",
            "hex": "#F2F4F8",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y-펄 화이트 멀티코트.webp"
          }
        ]
      },
      {
        "name": "모델Y L",
        "detailModels": [
          {
            "name": "L AWD",
            "trims": [
              "A/T"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-304",
            "name": "글레이셔 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y L-글레이셔 블루.webp"
          },
          {
            "id": "paint-305",
            "name": "다이아몬드 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y L-다이아몬드 블랙.webp"
          },
          {
            "id": "paint-306",
            "name": "스텔스 그레이",
            "hex": "#373942",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y L-스텔스 그레이.webp"
          },
          {
            "id": "paint-307",
            "name": "울트라 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y L-울트라 레드.webp"
          },
          {
            "id": "paint-308",
            "name": "코스믹 실버",
            "hex": "#B0AAAF",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y L-코스믹 실버.webp"
          },
          {
            "id": "paint-309",
            "name": "펄 화이트 멀티코트",
            "hex": "#F2F4F8",
            "border": "#cfd5dc",
            "image": "images/vehicles/테슬라/모델Y L-펄 화이트 멀티코트.webp"
          }
        ]
      }
    ]
  },
  {
    "name": "랜드로버",
    "short": "LAND ROVER",
    "market": "import",
    "ownBackground": false,
    "cars": [
      {
        "name": "더 뉴 레인지로버",
        "detailModels": [
          {
            "name": "P530",
            "trims": [
              "Autobiography"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-lr-01-01",
            "name": "UNV 콘스텔레이션 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-UNV 콘스텔레이션 블루.webp"
          },
          {
            "id": "paint-lr-01-02",
            "name": "UNV 플럭스 실버",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-UNV 플럭스 실버.webp"
          },
          {
            "id": "paint-lr-01-03",
            "name": "바레신 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-바레신 블루.webp"
          },
          {
            "id": "paint-lr-01-04",
            "name": "바투미 골드",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-바투미 골드.webp"
          },
          {
            "id": "paint-lr-01-05",
            "name": "벨그라비아 그린",
            "hex": "#42634f",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-벨그라비아 그린.webp"
          },
          {
            "id": "paint-lr-01-06",
            "name": "벨로시티 블루 글로스 피니시",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-벨로시티 블루 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-07",
            "name": "벨로시티 블루 새틴 피니시",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-벨로시티 블루 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-08",
            "name": "브리티시 레이싱 그린 새틴 피니시",
            "hex": "#42634f",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-브리티시 레이싱 그린 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-09",
            "name": "브리티시 레이싱 그린",
            "hex": "#42634f",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-브리티시 레이싱 그린.webp"
          },
          {
            "id": "paint-lr-01-10",
            "name": "산토리니 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-산토리니 블랙.webp"
          },
          {
            "id": "paint-lr-01-11",
            "name": "샤랑트 그레이",
            "hex": "#403E3D",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-샤랑트 그레이.webp"
          },
          {
            "id": "paint-lr-01-12",
            "name": "선셋 골드 글로스 피니시",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-선셋 골드 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-13",
            "name": "선셋 골드 새틴 피니시",
            "hex": "#a98650",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-선셋 골드 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-14",
            "name": "아이거 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-아이거 그레이.webp"
          },
          {
            "id": "paint-lr-01-15",
            "name": "아이시 화이트 글로스 피니시",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-아이시 화이트 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-16",
            "name": "아이시 화이트 새틴 피니시",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-아이시 화이트 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-17",
            "name": "애미시스트 그레이 퍼플 글로스 피니시",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-애미시스트 그레이 퍼플 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-18",
            "name": "에테리얼 프로스트 실버 글로스 피니시",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-에테리얼 프로스트 실버 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-19",
            "name": "에테리얼 프로스트 실버 새틴 피니시",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-에테리얼 프로스트 실버 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-20",
            "name": "오스투니 펄 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-오스투니 펄 화이트.webp"
          },
          {
            "id": "paint-lr-01-21",
            "name": "옵시디언 블랙 글로스 피니시",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-옵시디언 블랙 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-22",
            "name": "옵시디언 블랙 새틴 피니시",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-옵시디언 블랙 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-23",
            "name": "이오니안 실버 글로스 피니시",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-이오니안 실버 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-24",
            "name": "이오니안 실버 새틴 피니시",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-이오니안 실버 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-25",
            "name": "카르파티안 그레이",
            "hex": "#3D3D3D",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-카르파티안 그레이.webp"
          },
          {
            "id": "paint-lr-01-26",
            "name": "토르말린 브라운 글로스 피니시",
            "hex": "#725246",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-토르말린 브라운 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-27",
            "name": "토르말린 브라운 새틴 피니시",
            "hex": "#725246",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-토르말린 브라운 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-28",
            "name": "페트롤릭스 블루 글로스 피니시",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-페트롤릭스 블루 글로스 피니시.webp"
          },
          {
            "id": "paint-lr-01-29",
            "name": "플럭스 실버 새틴 피니시",
            "hex": "#b9bec5",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-플럭스 실버 새틴 피니시.webp"
          },
          {
            "id": "paint-lr-01-30",
            "name": "후지 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/더 뉴 레인지로버-후지 화이트.webp"
          }
        ]
      },
      {
        "name": "디펜더 90",
        "detailModels": [
          {
            "name": "D250",
            "trims": [
              "XS Edition"
            ]
          },
          {
            "name": "P400",
            "trims": [
              "X"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-lr-04-01",
            "name": "곤드와나 스톤",
            "hex": "#9a968b",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 90-곤드와나 스톤.webp"
          },
          {
            "id": "paint-lr-04-02",
            "name": "보라스코 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 90-보라스코 그레이.webp"
          },
          {
            "id": "paint-lr-04-03",
            "name": "산토리니 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 90-산토리니 블랙.webp"
          },
          {
            "id": "paint-lr-04-04",
            "name": "울스톤 그린",
            "hex": "#42634f",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 90-울스톤 그린.webp"
          },
          {
            "id": "paint-lr-04-05",
            "name": "태즈먼 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 90-태즈먼 블루.webp"
          },
          {
            "id": "paint-lr-04-06",
            "name": "후지 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 90-후지 화이트.webp"
          }
        ]
      },
      {
        "name": "디펜더 110",
        "detailModels": [
          {
            "name": "D250",
            "trims": [
              "X-Dynamic SE"
            ]
          },
          {
            "name": "D300",
            "trims": [
              "X-Dynamic HSE"
            ]
          },
          {
            "name": "P300",
            "trims": [
              "X-Dynamic SE"
            ]
          },
          {
            "name": "P400",
            "trims": [
              "Trophy Edition",
              "X"
            ]
          },
          {
            "name": "P635",
            "trims": [
              "OCTA",
              "OCTA Black"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-lr-02-01",
            "name": "곤드와나 스톤",
            "hex": "#9a968b",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 110-곤드와나 스톤.webp"
          },
          {
            "id": "paint-lr-02-02",
            "name": "보라스코 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 110-보라스코 그레이.webp"
          },
          {
            "id": "paint-lr-02-03",
            "name": "산토리니 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 110-산토리니 블랙.webp"
          },
          {
            "id": "paint-lr-02-04",
            "name": "울스톤 그린",
            "hex": "#42634f",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 110-울스톤 그린.webp"
          },
          {
            "id": "paint-lr-02-05",
            "name": "태즈먼 블루",
            "hex": "#315d88",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 110-태즈먼 블루.webp"
          },
          {
            "id": "paint-lr-02-06",
            "name": "후지 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 110-후지 화이트.webp"
          }
        ]
      },
      {
        "name": "디펜더 130",
        "detailModels": [
          {
            "name": "P400 MHEV",
            "trims": [
              "Outbound",
              "X-Dynamic HSE"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-lr-03-01",
            "name": "곤드와나 스톤",
            "hex": "#9a968b",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 130-곤드와나 스톤.webp"
          },
          {
            "id": "paint-lr-03-02",
            "name": "보라스코 그레이",
            "hex": "#7e858d",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 130-보라스코 그레이.webp"
          },
          {
            "id": "paint-lr-03-03",
            "name": "산토리니 블랙",
            "hex": "#17191c",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 130-산토리니 블랙.webp"
          },
          {
            "id": "paint-lr-03-04",
            "name": "세도나 레드",
            "hex": "#a92b31",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 130-세도나 레드.webp"
          },
          {
            "id": "paint-lr-03-05",
            "name": "울스톤 그린",
            "hex": "#42634f",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 130-울스톤 그린.webp"
          },
          {
            "id": "paint-lr-03-06",
            "name": "후지 화이트",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/랜드로버/디펜더 130-후지 화이트.webp"
          }
        ]
      }
    ]
  },
  {
    "name": "폭스바겐",
    "short": "VOLKSWAGEN",
    "market": "import",
    "ownBackground": false,
    "cars": [
      {
        "name": "ID.4",
        "detailModels": [
          {
            "name": "EV 82kWh",
            "trims": [
              "Pro Lite",
              "Pro"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-vw-01-01",
            "name": "그레나딜라 블랙 메탈릭&블랙",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.4-그레나딜라 블랙 메탈릭&블랙.webp"
          },
          {
            "id": "paint-vw-01-02",
            "name": "글레이셔 화이트 메탈릭&블랙",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.4-글레이셔 화이트 메탈릭&블랙.webp"
          },
          {
            "id": "paint-vw-01-03",
            "name": "문스톤 그레이&블랙",
            "hex": "#64686D",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.4-문스톤 그레이&블랙.webp"
          },
          {
            "id": "paint-vw-01-04",
            "name": "블루 더스크 메탈릭&블랙",
            "hex": "#25336F",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.4-블루 더스크 메탈릭&블랙.webp"
          }
        ]
      },
      {
        "name": "ID.5",
        "detailModels": [
          {
            "name": "EV 82.8kWh",
            "trims": [
              "Pro Lite",
              "Pro"
            ]
          }
        ],
        "paints": [
          {
            "id": "paint-vw-02-01",
            "name": "그레나딜라 블랙 메탈릭",
            "hex": "#222222",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.5-그레나딜라 블랙 메탈릭.webp"
          },
          {
            "id": "paint-vw-02-02",
            "name": "글레이셔 화이트 메탈릭",
            "hex": "#f3f2ed",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.5-글레이셔 화이트 메탈릭.webp"
          },
          {
            "id": "paint-vw-02-03",
            "name": "문스톤 그레이",
            "hex": "#7D8186",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.5-문스톤 그레이.webp"
          },
          {
            "id": "paint-vw-02-04",
            "name": "블루 더스크 메탈릭",
            "hex": "#1C2B68",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.5-블루 더스크 메탈릭.webp"
          },
          {
            "id": "paint-vw-02-05",
            "name": "킹스 레드 메탈릭",
            "hex": "#9b2327",
            "border": "#cfd5dc",
            "image": "images/vehicles/폭스바겐/ID.5-킹스 레드 메탈릭.webp"
          }
        ]
      }
    ]
  }
];
  // 숨긴 차량은 원본 데이터를 보존하고 선택·검색·직접 링크 대상에서 제외합니다.
  vehicleCatalog.forEach(brand => {
    brand.cars = brand.cars.filter(car => car.hidden !== true);
  });

  const brands = vehicleCatalog.map(brand => ({
    ...brand,
    cars: brand.cars.map(car => car.name)
  }));

  // 출고 후기 → STEP 01 실제 차량 선택 연결. 현재 등록된 차량만 연결하고,
  // 후기의 모델명/제목을 함께 확인해 일반/하이브리드/전기 모델 혼선을 방지합니다.
  // 후기의 차종명에 자주 쓰이는 다른 표기/오타를 공식 차량명으로 통일합니다.
  // 일반 모델과 하이브리드/EV의 구분은 아래 차량 매칭 단계에서 계속 검사합니다.
  const reviewVehicleNormalize = text => String(text || "")
    .toLocaleLowerCase("ko-KR")
    .replace(/h[.\s-]*e[.\s-]*v\b|hybrid/gi, "하이브리드")
    .replace(/[^a-z0-9가-힣]/g, "")
    .replace(/펠리세이드|펠리사이드|팰리사이드|팔리세이드/g, "팰리세이드")
    .replace(/소나타/g, "쏘나타")
    .replace(/산타페/g, "싼타페")
    .replace(/소렌토|쏘랭토/g, "쏘렌토")
    .replace(/아반테/g, "아반떼")
    .replace(/그렌저|그렌져|그랜져/g, "그랜저")
    .replace(/투산/g, "투싼");

  // 정확한 매칭에 실패한 경우에만 긴 차종명에서 1글자 오타를 허용합니다.
  // 짧은 모델명(EV3/EV4, G80/G90 등)은 서로 혼동하기 쉬워 추측하지 않습니다.
  function reviewVehicleOneEditApart(first, second) {
    if (Math.abs(first.length - second.length) > 1 || first === second) return false;
    let a = 0, b = 0, edits = 0;
    while (a < first.length && b < second.length) {
      if (first[a] === second[b]) { a++; b++; continue; }
      if (++edits > 1) return false;
      if (first.length >= second.length) a++;
      if (second.length >= first.length) b++;
    }
    return edits + Number(a < first.length || b < second.length) === 1;
  }

  function reviewVehicleTypoScore(text, alias, sourceScore) {
    if (!text || alias.length < 5) return 0;
    // 모델명 또는 제목 앞부분(브랜드명이 포함될 수 있음)에서만 비교합니다.
    for (let pos = 0; pos <= Math.min(12, text.length - 4); pos++) {
      for (const size of [alias.length - 1, alias.length, alias.length + 1]) {
        if (size < 4 || pos + size > text.length) continue;
        if (reviewVehicleOneEditApart(text.slice(pos, pos + size), alias)) {
          return sourceScore + alias.length * 2 - pos;
        }
      }
    }
    return 0;
  }

  function findVehicleByReviewTypo(review, modelText, titleText, wantsHybrid, wantsElectric) {
    const explicitBrand = reviewVehicleNormalize(review.brand);
    const brandAliases = {
      "메르세데스벤츠": "벤츠", "mercedesbenz": "벤츠",
      "kg모빌리티": "KGM", "쌍용": "KGM", "쌍용자동차": "KGM"
    };
    const normalizedBrand = reviewVehicleNormalize(brandAliases[explicitBrand] || review.brand);
    const maybachReview = /maybach|마이바흐/i.test(`${review.model || ""} ${review.title || ""}`);
    const markets = typeof MARKETS_FOR_REVIEWS === "undefined" ? [DEFAULT_MARKET] : MARKETS_FOR_REVIEWS;
    const candidates = [];

    for (const brand of vehicleCatalog.filter(item => markets.includes(item.market))) {
      const registeredBrand = reviewVehicleNormalize(brand.name);
      if (normalizedBrand && !normalizedBrand.includes(registeredBrand) &&
          !registeredBrand.includes(normalizedBrand)) continue;
      for (const car of brand.cars) {
        const name = car.name;
        if (brand.name === "벤츠" && maybachReview && !name.startsWith("마이바흐")) continue;
        const hybrid = /하이브리드/.test(name);
        const electric = /(?:\sEV$|\sEVX$|일렉트릭|일렉트리파이드)/i.test(name);
        if (brand.market === "domestic" && (hybrid !== wantsHybrid || electric !== wantsElectric)) continue;
        const baseName = name
          .replace(/\s+하이브리드(?:\s+E-Tech)?$/i, "")
          .replace(/\s+(?:EV|EVX|일렉트릭)$/i, "")
          .replace(/^일렉트리파이드\s+/i, "");
        const aliases = [...new Set([reviewVehicleNormalize(name), reviewVehicleNormalize(baseName)])];
        let score = 0;
        for (const alias of aliases) {
          score = Math.max(score,
            reviewVehicleTypoScore(modelText, alias, 100),
            reviewVehicleTypoScore(titleText, alias, 60));
        }
        if (score) candidates.push({ brandName: brand.name, carName: name, market: brand.market, score });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    if (!candidates.length) return null;
    // 비슷한 점수로 두 차량이 후보가 되면 잘못된 차량으로 보내지 않습니다.
    if (candidates[1] && candidates[0].score - candidates[1].score < 8) return null;
    const { brandName, carName, market } = candidates[0];
    return { brandName, carName, market };
  }

  function findVehicleFromReview(review) {
    if (!review || typeof review !== "object") return null;
    const modelText = reviewVehicleNormalize(review.model);
    const titleText = reviewVehicleNormalize(review.title);
    const both = `${modelText} ${titleText}`;
    if (!modelText && !titleText) return null;

    const wantsHybrid = /하이브리드|hev|hybrid|e[-\s]?tech/i.test(`${review.model || ""} ${review.title || ""}`);
    const wantsElectric = /(?:\bEV\b|일렉트릭|일렉트리파이드|전동화|전기차|EVX)/i.test(`${review.model || ""} ${review.title || ""}`);
    let best = null;

    for (const brand of vehicleCatalog.filter(item => item.market === DEFAULT_MARKET)) {
      for (const car of brand.cars) {
        const name = car.name;
        const hybrid = /하이브리드/.test(name);
        const electric = /(?:\sEV$|\sEVX$|일렉트릭|일렉트리파이드)/i.test(name);
        if (hybrid !== wantsHybrid || electric !== wantsElectric) continue;

        const exact = reviewVehicleNormalize(name);
        const base = reviewVehicleNormalize(name
          .replace(/\s+하이브리드(?:\s+E-Tech)?$/i, "")
          .replace(/\s+(?:EV|EVX|일렉트릭)$/i, "")
          .replace(/^일렉트리파이드\s+/i, ""));
        const extraAliases = {
          "포터2": ["포터"],
          "렉스턴 뉴 아레나": ["렉스턴"],
          "트랙스 크로스오버": ["트랙스"]
        };
        const aliases = [exact, base, ...(extraAliases[name] || []).map(reviewVehicleNormalize)]
          .filter(word => word.length >= 2);
        let score = 0;
        for (const word of aliases) {
          if (modelText.includes(word)) score = Math.max(score, 100 + word.length * 2 + (word === exact ? 30 : 0));
          else if (titleText.includes(word)) score = Math.max(score, 60 + word.length * 2 + (word === exact ? 15 : 0));
        }
        if (!score) continue;
        // 짧은 차종명(G80, K5 등)이 타 브랜드 모델명 안에서 우연히 겹치지 않도록 조정.
        const explicitBrand = reviewVehicleNormalize(review.brand);
        const registeredBrand = reviewVehicleNormalize(brand.name);
        const isSameBrand = !explicitBrand || explicitBrand.includes(registeredBrand) ||
          registeredBrand.includes(explicitBrand) ||
          (brand.name === "KGM" && ["kg모빌리티", "쌍용", "쌍용자동차"].some(alias => explicitBrand.includes(alias)));
        if (!isSameBrand) continue;
        if (!best || score > best.score) best = { brandName: brand.name, carName: name, score };
      }
    }
    return best ? { brandName: best.brandName, carName: best.carName } :
      findVehicleByReviewTypo(review, modelText, titleText, wantsHybrid, wantsElectric);
  }

  function openReviewVehicleList(vehicle) {
    if (!vehicle || typeof vehicle !== "object") return;
    const brand = vehicleCatalog.find(item => item.name === vehicle.brandName && item.market === DEFAULT_MARKET);
    if (!brand || !brand.cars.some(car => car.name === vehicle.carName)) return;

    // 후기 버튼을 누르면 목록에서 다시 클릭하지 않아도 해당 차량의
    // 이미지 및 외장 색상 선택 단계가 바로 열리도록 합니다.
    state.step = 1;
    state.market = DEFAULT_MARKET;
    state.brandName = brand.name;
    state.carName = vehicle.carName;
    state.paintId = ""; // 후기의 외장 색상을 임의로 선택하지 않습니다.
    resetSelectionsAfterVehicleChange();
    rememberWizardStep();
    render();

    // 일반 차량 카드 클릭 시와 같은 위치로 이동해 차량 이미지와
    // 외장 색상 버튼을 함께 보여 줍니다(하단 고정 버튼은 기존 그대로).
    scrollToNextSelection(".wizard-car-card", "start", 76);
  }

  window.autogenieReviewVehicleBridge = {
    findReviewVehicle: findVehicleFromReview,
    openVehicleList: openReviewVehicleList
  };

  const fallbackImage = "images/g_g90.png";

  /* ==============================
     방문자 보안 정보 수집
  ============================== */

  const AUTOJINI_VISITOR_ID_KEY = "autojiniVisitorId";
  const AUTOJINI_ENTRY_TIME_KEY = "autojiniEntryTime";

  // 페이지를 새로 열 때마다 새로운 방문 1건으로 구분합니다.
  const AUTOJINI_CURRENT_VISIT_SESSION_ID =
    window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `visit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;

  function getAutojiniVisitorId() {
    let visitorId = "";

    try {
      visitorId = localStorage.getItem(AUTOJINI_VISITOR_ID_KEY) || "";
    } catch (error) {
      console.warn("방문자 ID를 읽지 못했습니다.", error);
    }

    if (!visitorId) {
      visitorId = window.crypto && typeof window.crypto.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `visitor_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;

      try {
        localStorage.setItem(AUTOJINI_VISITOR_ID_KEY, visitorId);
      } catch (error) {
        console.warn("방문자 ID를 저장하지 못했습니다.", error);
      }
    }

    return visitorId;
  }

  function getAutojiniVisitSessionId() {
    return AUTOJINI_CURRENT_VISIT_SESSION_ID;
  }


  function initializeAutojiniEntryTime() {
    try {
      if (!sessionStorage.getItem(AUTOJINI_ENTRY_TIME_KEY)) {
        sessionStorage.setItem(AUTOJINI_ENTRY_TIME_KEY, String(Date.now()));
      }
    } catch (error) {
      console.warn("페이지 접속 시간을 저장하지 못했습니다.", error);
    }
  }

  function getAutojiniElapsedSeconds() {
    try {
      const entryTime = Number(sessionStorage.getItem(AUTOJINI_ENTRY_TIME_KEY));

      if (!entryTime || Number.isNaN(entryTime)) return 0;

      return Math.max(0, Math.floor((Date.now() - entryTime) / 1000));
    } catch (error) {
      console.warn("제출 소요시간을 계산하지 못했습니다.", error);
      return 0;
    }
  }

  function getAutojiniSecurityData() {
    const securityData = {
      visitorId: getAutojiniVisitorId(),
      elapsedSeconds: getAutojiniElapsedSeconds()
    };

    console.log("AUTOJINI 견적 보안정보", securityData);
    return securityData;
  }

  initializeAutojiniEntryTime();

  // Google Apps Script를 웹앱으로 배포한 뒤 아래 주소만 교체하세요.
  // 예: https://script.google.com/macros/s/AKfycb.../exec
  const GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwbN9KUT6PaeO9vvmGYcmLNAM7a6zu5_lDse_P_iilkBzKGOSauNSPcwBGMvgUYUaMP/exec";

  /* =========================================================
    방문 유입 로그 + 실제 사이트 체류시간 측정

    - visitorId: 같은 브라우저 사용자를 구분하는 ID (기존 값 재사용)
    - visitSessionId: 이번 사이트 방문 1회를 구분하는 ID
    - 실제 화면에 사이트가 보이는 시간만 체류시간으로 누적
    - 다른 앱/탭 이동, 홈 화면, 화면 잠금 시간은 제외
    - 탭/사이트를 닫았다가 다시 접속하면 새 방문으로 기록
  ========================================================= */

  const AUTOJINI_VISIT_LOGGED_KEY = "autogenie_integrated_visit_logged_v2";
  const AUTOJINI_VISIT_SESSION_ID_KEY = "autogenie_integrated_visit_session_id_v2";
  const AUTOJINI_VISIT_HEARTBEAT_MS = 10000;

  let autojiniVisitSessionId = "";
  let autojiniVisitActiveMs = 0;
  let autojiniVisitActiveStartedAt = null;
  let autojiniVisitLastSentSeconds = -1;
  let autojiniVisitHeartbeatTimer = null;
  let autojiniVisitReady = false;

  function createAutojiniVisitSessionId() {
    return window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `visit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }

  function getOrCreateAutojiniVisitSessionId() {
    try {
      const savedId = sessionStorage.getItem(AUTOJINI_VISIT_SESSION_ID_KEY) || "";

      if (savedId) {
        return savedId;
      }

      const newId = createAutojiniVisitSessionId();
      sessionStorage.setItem(AUTOJINI_VISIT_SESSION_ID_KEY, newId);

      // 예전 코드에서 방문 완료 표시만 남아 있는 경우
      // 새 세션 ID에 맞춰 방문로그를 다시 생성합니다.
      sessionStorage.removeItem(AUTOJINI_VISIT_LOGGED_KEY);

      return newId;
    } catch (error) {
      console.warn("방문 세션 ID를 저장하지 못했습니다.", error);
      return createAutojiniVisitSessionId();
    }
  }

  function getReferrerDomain(referrer) {
    if (!referrer) {
      return "직접 접속";
    }

    try {
      return new URL(referrer).hostname.replace(/^www\./, "");
    } catch (error) {
      return "외부 유입";
    }
  }

  function getDeviceType() {
    const userAgent = navigator.userAgent.toLowerCase();

    const isTablet =
      /ipad|tablet|playbook|silk/.test(userAgent) ||
      (/android/.test(userAgent) && !/mobile/.test(userAgent));

    if (isTablet) {
      return "태블릿";
    }

    if (/android|iphone|ipod|windows phone|mobile/.test(userAgent)) {
      return "모바일";
    }

    return "PC";
  }

  function getBrowserName() {
    const userAgent = navigator.userAgent;

    if (/Whale\//i.test(userAgent)) return "Whale";
    if (/Edg\//i.test(userAgent)) return "Edge";
    if (/SamsungBrowser\//i.test(userAgent)) return "Samsung Internet";
    if (/OPR\//i.test(userAgent)) return "Opera";
    if (/Firefox\//i.test(userAgent)) return "Firefox";
    if (/Chrome\//i.test(userAgent)) return "Chrome";
    if (/Safari\//i.test(userAgent)) return "Safari";

    return "기타";
  }

  // IP 조회는 방문 저장과 병렬로 실행합니다. 여러 기능의 IP 조회는 한 번의 요청을 공유합니다.
  let autojiniIpLookupInFlight = null;
  let autojiniCachedIp = "";
  function autojiniIsValidIp(value) {
    const ip = String(value || "").trim();
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
      return ip.split(".").every(part => Number(part) >= 0 && Number(part) <= 255);
    }
    return ip.includes(":") && /^[0-9a-f:.]+$/i.test(ip) && ip.length <= 45;
  }

  async function getPublicIpAddress() {
    if (autojiniCachedIp) return autojiniCachedIp;
    if (autojiniIpLookupInFlight) return autojiniIpLookupInFlight;

    const services = [
      { url: "https://api.ipify.org?format=json", text: false },
      { url: "https://api64.ipify.org?format=json", text: false },
      { url: "https://icanhazip.com/", text: true }
    ];

    autojiniIpLookupInFlight = new Promise(resolve => {
      let settled = false;
      let pending = services.length;
      const controllers = [];
      services.forEach(async (service, index) => {
        // 기본 제공업체가 빨리 응답하면 다른 외부 업체에는 접속하지 않습니다.
        if (index > 0) await new Promise(next => window.setTimeout(next, index === 1 ? 350 : 850));
        if (settled) {
          pending -= 1;
          return;
        }
        const controller = new AbortController();
        controllers.push(controller);
        const timeout = window.setTimeout(() => controller.abort(), 4500);
        try {
          const response = await fetch(service.url, {
            method: "GET", cache: "no-store", signal: controller.signal
          });
          if (!response.ok) throw new Error("IP service HTTP " + response.status);
          const raw = service.text ? await response.text() : (await response.json()).ip;
          const ip = String(raw || "").trim();
          if (!settled && autojiniIsValidIp(ip)) {
            settled = true;
            autojiniCachedIp = ip;
            resolve(ip);
            controllers.forEach(other => { if (other !== controller) other.abort(); });
          }
        } catch (_) {
          // 한 제공업체의 네트워크/CORS 오류는 다른 제공업체의 성공에 영향 없음.
        } finally {
          window.clearTimeout(timeout);
          pending -= 1;
          if (!settled && pending === 0) {
            settled = true;
            resolve("조회 실패");
          }
        }
      });
    });
    try { return await autojiniIpLookupInFlight; }
    finally { autojiniIpLookupInFlight = null; }
  }

  function postAutojiniVisitData(data, preferBeacon = false) {
    if (!GOOGLE_APPS_SCRIPT_URL) {
      return Promise.resolve(false);
    }

    const body = new URLSearchParams();

    Object.entries(data).forEach(([key, value]) => {
      if (value === undefined || value === null) {
        return;
      }

      body.append(key, String(value));
    });

    if (
      preferBeacon &&
      typeof navigator.sendBeacon === "function"
    ) {
      try {
        const blob = new Blob(
          [body.toString()],
          { type: "application/x-www-form-urlencoded;charset=UTF-8" }
        );

        if (navigator.sendBeacon(GOOGLE_APPS_SCRIPT_URL, blob)) {
          return Promise.resolve(true);
        }
      } catch (error) {
        console.warn("체류시간 Beacon 전송 실패", error);
      }
    }

    return fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
      },
      body: body.toString(),
      keepalive: true
    })
      .then(() => true)
      .catch(error => {
        console.error("방문 로그 전송 실패:", error);
        return false;
      });
  }

  // no-cors POST는 서버 저장 실패도 브라우저에서 성공처럼 보일 수 있습니다.
  // 방문자ID+방문세션ID 조합으로 저장 여부(true/false)만 확인합니다.
  function confirmAutojiniVisitSaved(visitorId, visitSessionId, requireIp = false) {
    return new Promise(resolve => {
      const callback = `autojiniVisitCheck_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const script = document.createElement("script");
      const url = new URL(GOOGLE_APPS_SCRIPT_URL);
      url.searchParams.set("action", "visit_status");
      url.searchParams.set("visitSessionId", visitSessionId);
      url.searchParams.set("visitorId", visitorId);
      url.searchParams.set("callback", callback);
      let complete = false;
      let timer;
      const finish = saved => {
        if (complete) return;
        complete = true;
        window.clearTimeout(timer);
        script.remove();
        try { delete window[callback]; } catch (_) { window[callback] = undefined; }
        resolve(saved);
      };
      window[callback] = result => finish(Boolean(result && result.success && result.saved && (!requireIp || result.ipSaved === true)));
      script.onerror = () => finish(false);
      timer = window.setTimeout(() => finish(false), 5000);
      script.src = url.toString();
      (document.head || document.documentElement).appendChild(script);
    });
  }

  // 접속 즉시 IP 조회를 시작합니다. 방문로그 저장 확인이 늦어져도 IP 조회는 진행됩니다.
  let autojiniVisitIpLookupStarted = false;
  let autojiniVisitResolvedIp = "";
  let autojiniVisitIpConfirmed = false;
  let autojiniVisitIpSyncTask = null;

  function startAutojiniVisitIpLookup() {
    if (autojiniVisitIpLookupStarted) return;
    autojiniVisitIpLookupStarted = true;
    autojiniVisitSessionId = autojiniVisitSessionId || getOrCreateAutojiniVisitSessionId();
    const attemptLookup = remainingRetries => {
      getPublicIpAddress().then(ip => {
        if (autojiniIsValidIp(ip)) {
          autojiniVisitResolvedIp = ip;
          void syncAutojiniVisitIp(); // 방문 기록 확인과 무관하게 먼저 후속 업데이트 시도
        } else if (remainingRetries > 0 && document.visibilityState !== "hidden") {
          window.setTimeout(() => attemptLookup(remainingRetries - 1), 5000);
        } else {
          void reportAutojiniVisitIpFailure();
        }
      }).catch(() => {
        if (remainingRetries > 0 && document.visibilityState !== "hidden") {
          window.setTimeout(() => attemptLookup(remainingRetries - 1), 5000);
        } else {
          void reportAutojiniVisitIpFailure();
        }
      });
    };
    attemptLookup(1);
  }

  // 모든 IP 조회 시도가 실패했을 때 임시 상태를 최종 실패로 변경합니다.
  // 실제 IP가 확인된 기록을 서버에서 덮어쓰지 않도록 방어합니다.
  async function reportAutojiniVisitIpFailure() {
    if (autojiniIsValidIp(autojiniVisitResolvedIp)) return;
    const sessionId = autojiniVisitSessionId || getOrCreateAutojiniVisitSessionId();
    const failure = {requestType: "page_visit_update", visitSessionId: sessionId, ipAddress: "조회 실패"};
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (autojiniIsValidIp(autojiniVisitResolvedIp)) return;
      await postAutojiniVisitData(failure);
      if (attempt < 2) await new Promise(resolve => window.setTimeout(resolve, 2500 * (attempt + 1)));
    }
  }

  function syncAutojiniVisitIp() {
    if (!autojiniIsValidIp(autojiniVisitResolvedIp) || autojiniVisitIpConfirmed) {
      return Promise.resolve(autojiniVisitIpConfirmed);
    }
    if (autojiniVisitIpSyncTask) return autojiniVisitIpSyncTask;
    const sessionId = autojiniVisitSessionId || getOrCreateAutojiniVisitSessionId();
    const visitorId = getAutojiniVisitorId();
    const ip = autojiniVisitResolvedIp;
    autojiniVisitIpSyncTask = (async () => {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        await postAutojiniVisitData({
          requestType: "page_visit_update", visitSessionId: sessionId,
          visitorId, activeSeconds: getAutojiniVisitActiveSeconds(), ipAddress: ip
        });
        await new Promise(resolve => window.setTimeout(resolve, 450 + 550 * attempt));
        if (await confirmAutojiniVisitSaved(visitorId, sessionId, true)) {
          autojiniVisitIpConfirmed = true;
          return true;
        }
      }
      return false;
    })();
    return autojiniVisitIpSyncTask.finally(() => { autojiniVisitIpSyncTask = null; });
  }

  function flushAutojiniVisitIpOnHide() {
    if (!autojiniVisitIpConfirmed && autojiniIsValidIp(autojiniVisitResolvedIp)) {
      void postAutojiniVisitData({
        requestType: "page_visit_update",
        visitSessionId: autojiniVisitSessionId || getOrCreateAutojiniVisitSessionId(),
        visitorId: getAutojiniVisitorId(),
        activeSeconds: getAutojiniVisitActiveSeconds(),
        ipAddress: autojiniVisitResolvedIp
      }, true);
    }
  }

  async function sendVisitLog() {
    autojiniVisitSessionId = getOrCreateAutojiniVisitSessionId();
    startAutojiniVisitIpLookup();
    try {
      if (sessionStorage.getItem(AUTOJINI_VISIT_LOGGED_KEY) === "true") return true;
    } catch (error) {
      console.warn("방문 기록 상태 확인 실패", error);
    }

    const visitorId = getAutojiniVisitorId();
    const referrer = document.referrer || "";
    const payload = {
      requestType: "page_visit",
      visitedAt: new Date().toISOString(),
      customerName: "",
      // IP 수집을 기다리면 방문 도중 페이지를 나갈 때 로그 자체가 누락될 수 있습니다.
      ipAddress: autojiniVisitResolvedIp || "IP 확인 중",
      referrerDomain: getReferrerDomain(referrer),
      referrerUrl: referrer || "직접 접속",
      visitorId,
      visitSessionId: autojiniVisitSessionId,
      siteDomain: location.hostname,
      siteSource: window.AUTOGENIE_SITE_CONFIG?.label || "",
      deviceType: getDeviceType(),
      browserName: getBrowserName(),
      ...window.AutoGenieTraffic?.getFields()
    };

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const accepted = await postAutojiniVisitData(payload);
      const confirmed = accepted && await confirmAutojiniVisitSaved(visitorId, autojiniVisitSessionId);
      if (confirmed) {
        try { sessionStorage.setItem(AUTOJINI_VISIT_LOGGED_KEY, "true"); } catch (_) {}
        // IP 조회는 저장 확인과 병렬로 시작했으며 이후 반영도 별도로 확인합니다.
        if (autojiniVisitResolvedIp) void syncAutojiniVisitIp();
        return true;
      }
      if (attempt < 2) await new Promise(resolve => window.setTimeout(resolve, 1000 * (attempt + 1)));
    }
    console.warn("방문로그 서버 저장 미확인: 나중에 재시도합니다.");
    return false;
  }

  function resumeAutojiniVisitTime() {
    if (
      !autojiniVisitReady ||
      document.visibilityState !== "visible" ||
      autojiniVisitActiveStartedAt !== null
    ) {
      return;
    }

    autojiniVisitActiveStartedAt = performance.now();
  }

  function pauseAutojiniVisitTime() {
    if (autojiniVisitActiveStartedAt === null) {
      return;
    }

    autojiniVisitActiveMs +=
      performance.now() - autojiniVisitActiveStartedAt;

    autojiniVisitActiveStartedAt = null;
  }

  function getAutojiniVisitActiveSeconds() {
    let totalMs = autojiniVisitActiveMs;

    if (autojiniVisitActiveStartedAt !== null) {
      totalMs += performance.now() - autojiniVisitActiveStartedAt;
    }

    return Math.max(0, Math.floor(totalMs / 1000));
  }

  function sendAutojiniVisitDuration(preferBeacon = false) {
    if (!autojiniVisitReady || !autojiniVisitSessionId) {
      return;
    }

    const activeSeconds = getAutojiniVisitActiveSeconds();

    if (
      !preferBeacon &&
      activeSeconds === autojiniVisitLastSentSeconds
    ) {
      return;
    }

    autojiniVisitLastSentSeconds = activeSeconds;

    postAutojiniVisitData(
      {
        requestType: "page_visit_update",
        visitorId: getAutojiniVisitorId(),
        visitSessionId: autojiniVisitSessionId,
        activeSeconds
      },
      preferBeacon
    );
  }

  function startAutojiniVisitHeartbeat() {
    if (autojiniVisitHeartbeatTimer) {
      window.clearInterval(autojiniVisitHeartbeatTimer);
    }

    autojiniVisitHeartbeatTimer = window.setInterval(() => {
      if (document.visibilityState !== "visible") {
        return;
      }

      sendAutojiniVisitDuration(false);
    }, AUTOJINI_VISIT_HEARTBEAT_MS);
  }

  function handleAutojiniVisibilityChange() {
    if (document.visibilityState === "hidden") {
      flushAutojiniVisitIpOnHide();
      pauseAutojiniVisitTime();
      sendAutojiniVisitDuration(true);
      return;
    }

    resumeAutojiniVisitTime();
  }

  function handleAutojiniPageHide() {
    flushAutojiniVisitIpOnHide();
    pauseAutojiniVisitTime();
    sendAutojiniVisitDuration(true);
  }

  function handleAutojiniPageShow() {
    resumeAutojiniVisitTime();
  }

  async function initializeAutojiniVisitTracking() {
    const visitSaved = await sendVisitLog();

    if (!visitSaved) {
      window.setTimeout(initializeAutojiniVisitTracking, 15000);
      return;
    }

    autojiniVisitReady = true;

    if (document.visibilityState === "visible") {
      autojiniVisitActiveStartedAt = performance.now();
    }

    startAutojiniVisitHeartbeat();
  }

  document.addEventListener(
    "visibilitychange",
    handleAutojiniVisibilityChange,
    { passive: true }
  );

  window.addEventListener(
    "pagehide",
    handleAutojiniPageHide,
    { passive: true }
  );

  window.addEventListener(
    "pageshow",
    handleAutojiniPageShow,
    { passive: true }
  );

  // 대형 이미지/배너까지 모두 로드될 때까지 기다리지 않고 방문부터 기록합니다.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeAutojiniVisitTracking, { once: true });
  } else {
    initializeAutojiniVisitTracking();
  }

  const trims = ["전체 모델", "2.5 가솔린", "3.5 가솔린", "3.5 가솔린 AWD"];
  const installmentTermOptions = (window.NaverFinanceData?.terms || [3, 6, 12, 24, 36, 48, 60]).map(months => `${months}개월`);

  // 사이트에는 제조사 공식 트림명을 그대로 표시하고,
  // 관리자 메일 전송 시에만 한글 보조명을 함께 붙입니다.
  const trimMailNameMap = {
    "Techno": "테크노",
    "Iconic": "아이코닉",
    "Esprit Alpine": "에스프리 알핀",
    "Esprit Alpine 1955": "에스프리 알핀 1955",
    "Escapade 파노라마 선루프 버전": "에스카파드 파노라마 선루프 버전",
    "Escapade 루프박스 버전": "에스카파드 루프박스 버전",
    "Modern": "모던",
    "Modern Plus": "모던 플러스",
    "Premium": "프리미엄",
    "Prestige": "프레스티지",
    "Inspiration": "인스퍼레이션",
    "Exclusive": "익스클루시브",
    "Black Exterior": "블랙 익스테리어",
    "N Line": "엔 라인",
    "GT-Line": "지티 라인",
    "M Sport": "엠 스포츠",
    "M Sport Pro": "엠 스포츠 프로",
    "M Sport Pro Special Edition": "엠 스포츠 프로 스페셜 에디션",
    "M Sport M Performance Parts Edition": "엠 스포츠 엠 퍼포먼스 파츠 에디션",
    "AMG Line": "에이엠지 라인",
    "Avantgarde": "아방가르드",
    "Advanced": "어드밴스드",
    "Night Edition": "나이트 에디션",
    "Ultra Bright": "울트라 브라이트",
    "Ultra Dark": "울트라 다크",
    "Black Edition": "블랙 에디션",
    "Premier": "프리미어",
    "Redline": "레드라인",
    "ACTIV": "액티브",
    "Basic": "베이직",
    "Black": "블랙",
    "FLUX": "플럭스",
    "H-Pick": "에이치 픽",
    "E-Lite": "이 라이트",
    "E-Value +": "이 밸류 플러스",
    "xLine (7인승)": "엑스라인 (7인승)",
    "X-Line": "엑스 라인"
  };

  function getTrimTextForMail(trimName) {
    const koreanName = trimMailNameMap[trimName];

    if (!koreanName || koreanName === trimName) {
      return trimName;
    }

    return `${trimName} (${koreanName})`;
  }
  const subsidyRegions = [
    "서울특별시", "부산광역시", "대구광역시", "인천광역시",
    "광주광역시", "대전광역시", "울산광역시", "세종특별자치시",
    "경기도", "강원특별자치도", "충청북도", "충청남도",
    "전북특별자치도", "전라남도", "경상북도", "경상남도", "제주특별자치도"
  ];

  const DEFAULT_MARKET = "domestic";

  const state = {
    step: 1,
    maxReachedStep: 1,
    market: DEFAULT_MARKET,
    brandName: "",
    carName: "",
    paintId: "",
    trim: "",
    subTrim: "",
    selectedOptions: [],
    openOptionInfoId: "",
    usage: "",
    initialCost: "",
    paymentAmount: "",
    lastPaymentType: "선수금",
    rentalInitialCost: "",
    rentalRate: "",
    mileage: "",
    installmentTerm: "",
    subsidyRegion: "",
    customerName: "",
    customerPhone: "",
    contactMethod: "",
    submitted: false
  };

  const content = document.getElementById("wizardContent");
  document.addEventListener("keydown", event => {
    if (event.key === "Tab") content.dataset.keyboardFocus = "true";
  });
  document.addEventListener("pointerdown", () => {
    delete content.dataset.keyboardFocus;
  }, { passive: true });
  const indicator = document.getElementById("stepIndicator");
  const actions = document.getElementById("wizardActions");
  const spacer = document.querySelector(".wizard-spacer");
  const backButton = document.getElementById("backButton");
  const consultButton = document.getElementById("consultButton");
  const nextButton = document.getElementById("nextButton");
  const form = document.getElementById("estimateForm");
  let optionDetailPageScroll = null;

  function lockOptionDetailPage() {
    if (optionDetailPageScroll) return;
    optionDetailPageScroll = { x: window.scrollX, y: window.scrollY };
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const stableGutter = CSS.supports("scrollbar-gutter: stable");
    const paddingRight = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
    document.body.style.setProperty("--option-detail-page-top", `${-optionDetailPageScroll.y}px`);
    document.body.style.setProperty("--option-detail-page-padding", `${paddingRight + (stableGutter ? 0 : scrollbarWidth)}px`);
    document.documentElement.classList.add("option-detail-open");
    document.body.classList.add("option-detail-open");
  }

  function unlockOptionDetailPage() {
    if (!optionDetailPageScroll) return;
    const previous = optionDetailPageScroll;
    optionDetailPageScroll = null;
    document.documentElement.classList.remove("option-detail-open");
    document.body.classList.remove("option-detail-open");
    document.body.style.removeProperty("--option-detail-page-top");
    document.body.style.removeProperty("--option-detail-page-padding");
    window.scrollTo({ left: previous.x, top: previous.y, behavior: "instant" });
  }

  document.getElementById("optionDetailClose")?.addEventListener("click", () => {
    document.getElementById("optionDetailDialog")?.close();
  });
  document.getElementById("optionDetailDialog")?.addEventListener("click", event => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("optionDetailDialog")?.addEventListener("close", event => {
    if (!event.currentTarget.open) unlockOptionDetailPage();
  });
  const reviewSection = document.getElementById("reviewSection");
  const reviewParking = document.getElementById("reviewParking");

  // [트림 상세 팝업 사용 여부]
  // false: 트림 버튼 클릭 시 설명 팝업 없이 즉시 선택 (기본 동작)
  // true : 기존처럼 트림 설명 팝업을 열고 확인 버튼을 눌러 선택
  // 할인율 배지와 차단 경고·견적 신청 기능에는 영향을 주지 않습니다.
  const ENABLE_TRIM_DETAIL_POPUP = false;

  // STEP 02: 상세 팝업을 사용할 때만 확인 후 subTrim에 반영합니다.
  const trimDetailModal = document.getElementById("trimDetailModal");
  const confirmTrimSelectionButton = document.getElementById("confirmTrimSelection");
  let pendingSubTrim = "";
  // 모바일 전체 화면을 닫을 때 임시 히스토리가 이전의 트림 선택값을 덮어쓰지 않도록 관리합니다.
  const TRIM_DETAIL_HISTORY_KEY = "autogenieTrimDetailScreen";
  let trimDetailHistoryActive = false;
  let trimDetailHistoryExitPending = false;


  // 차종·트림별 옵션과 사진 경로는 js/options-config.js 하나에서 관리합니다.
  const OPTION_CONFIG = window.AUTOGENIE_OPTION_CONFIG || {};
  const OPTION_PREVIEW_COUNT = 6;
  const TRIM_OPTION_DATA = OPTION_CONFIG.byTrim || {};
  const OPTION_CATEGORIES = ["전체", ...new Set(
    (Array.isArray(OPTION_CONFIG.categories) ? OPTION_CONFIG.categories : [])
      .filter(category => category && category.enabled !== false && typeof category.name === "string" && category.name.trim() && category.name !== "전체")
      .map(category => category.name)
  )];
  if (!window.AUTOGENIE_OPTION_CONFIG) {
    console.error("js/options-config.js를 불러오지 못했습니다. 옵션 관리 파일의 경로를 확인하세요.");
  }

  function getCurrentTrimOptionKey() {
    if (!state.brandName || !state.carName || !state.trim || !state.subTrim) return "";
    return `${state.brandName}|${state.carName}|${state.trim}|${state.subTrim}`;
  }

  function getPaintSurcharge(paint = currentPaint()) {
    if (!paint || !isTrimAvailableForPaint(state.subTrim, paint, state.trim)) return 0;
    const configuration = `${state.trim}|${state.subTrim}`;
    const price = Number(paint.surchargeByTrim?.[configuration] ?? paint.surcharge ?? 0);
    return Number.isFinite(price) && price > 0 ? price : 0;
  }

  function paintChoiceHtml(paint = currentPaint()) {
    return paintDisplayName(paint) || "색상을 선택해 주세요";
  }

  function getSelectedPaintSurchargeOption() {
    const paint = currentPaint();
    const price = getPaintSurcharge(paint);
    if (!paint || !price) return null;
    return {
      id: `paint-surcharge:${paint.id}`,
      name: `${paint.name} 외장색 추가금`,
      cardTitle: `${paint.name} 외장색`,
      category: "외장 색상",
      status: "선택 옵션",
      price: `${price.toLocaleString("ko-KR")}원`,
      image: paintImagePath(paint),
      showDetails: false,
      requiredForTrim: true,
      requiredPaintNames: [paint.name],
      selectionNote: "외장 색상에서 변경할 수 있습니다.",
      isPaintSurcharge: true
    };
  }

  function getCurrentTrimOptions() {
    const options = TRIM_OPTION_DATA[getCurrentTrimOptionKey()] || [];
    const showDetails = getCurrentOptionLayout().showDetails === true;
    const configuredOptions = Array.isArray(options)
      ? options.filter(item => item && item.enabled !== false).map(item => ({ ...item, ...(item.requiredPaintNames ? { requiredForTrim: item.requiredForTrim || item.requiredPaintNames.includes(currentPaint()?.name) } : {}), showDetails: item.showDetails ?? showDetails }))
      : [];
    const paintOption = getSelectedPaintSurchargeOption();
    return paintOption ? [paintOption, ...configuredOptions] : configuredOptions;
  }

  function getCurrentOptionLayout() {
    return OPTION_CONFIG.layoutsByCar?.[`${state.brandName}|${state.carName}`] || OPTION_CONFIG.layoutsByBrand?.[state.brandName] || {};
  }

  function getCurrentOptionCategories(group = "선택 옵션") {
    const configured = getCurrentOptionLayout().categories?.[group];
    const categories = Array.isArray(configured) ? ["전체", ...new Set(configured)] : [...OPTION_CATEGORIES];
    if (group === "선택 옵션" && getPaintSurcharge() && !categories.includes("외장 색상")) categories.push("외장 색상");
    return categories;
  }

  function formatOptionDetailText(value) {
    let text = String(value ?? "");
    const decoder = document.createElement("textarea");
    for (let pass = 0; pass < 2; pass += 1) {
      text = text.replace(/&(?:#\d+|#x[\da-f]+|[a-z][\da-z]*);/gi, entity => {
        decoder.innerHTML = entity;
        return decoder.value;
      });
    }
    return text
      .replace(/<br\s*\/?\s*>/gi, "\n")
      .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, "\n")
      .replace(/<\/?[a-z][^>]*>/gi, "")
      .replace(/\r\n?/g, "\n")
      .replace(/\u00a0/g, " ")
      .trim();
  }

  // 직접 선택한 품목은 유지하고, 패키지 포함 품목의 선택 상태를 별도로 계산합니다.
  function getEffectiveOptionIds(selectedIds = new Set(state.selectedOptions || []), options = getCurrentTrimOptions()) {
    const effective = new Set([...selectedIds].filter(id => {
      const item = options.find(option => option.id === id);
      return isOptionAvailableForPaint(item);
    }));
    options.filter(item => item.status === "선택 옵션" && item.requiredForTrim).forEach(item => effective.add(item.id));
    const pending = [...effective];
    while (pending.length) {
      const optionId = pending.pop();
      const item = options.find(option => option.id === optionId);
      for (const id of [...(item?.includes || []), ...(item?.autoSelects || [])]) {
        if (!effective.has(id) && options.some(option => option.id === id && option.status === "선택 옵션")) {
          effective.add(id);
          pending.push(id);
        }
      }
    }
    return effective;
  }

  function getOptionPackageOwner(item, selectedIds = getEffectiveOptionIds(), options = getCurrentTrimOptions()) {
    return options.find(option => option.id !== item.id && selectedIds.has(option.id) && option.includes?.includes(item.id));
  }

  function getOptionRequiredOwner(item, selectedIds = getEffectiveOptionIds(), options = getCurrentTrimOptions()) {
    return options.find(option => option.id !== item.id && selectedIds.has(option.id) && option.autoSelects?.includes(item.id));
  }

  function getSelectedOptionObjects() {
    const options = getCurrentTrimOptions();
    const selected = getEffectiveOptionIds(new Set(state.selectedOptions || []), options);
    return options.filter(item => item.status === "선택 옵션" && selected.has(item.id))
      .map(item => getOptionPackageOwner(item, selected, options) ? { ...item, price: "0원" } : item);
  }

  function getSelectedOptionSummary() {
    const selected = getSelectedOptionObjects();
    return selected.length ? selected.map(item => `${item.name}${item.isPaintSurcharge ? ` (${item.price})` : ""}`).join(", ") : "선택 없음";
  }

  function getSelectedOptionTotalLabel() {
    const prices = getSelectedOptionObjects()
      .filter(item => item.status === "선택 옵션")
      .map(item => String(item.price ?? "").replace(/,/g, "").trim());
    // 가격 미정 문구를 0원으로 합산하지 않습니다.
    if (prices.some(price => !/^-?\d+\s*원?$/.test(price))) return "가격 확인 필요";
    const total = prices.reduce((sum, price) => sum + Number(price.replace(/\s*원$/, "")), 0);
    return `${total.toLocaleString("ko-KR")}원`;
  }

  function isOptionAvailableForPaint(item, paint = currentPaint()) {
    if (state.brandName === "KGM" && ["토레스 EVX", "액티언", "액티언 하이브리드"].includes(state.carName) && isTwoTonePaint(paint) && item?.name === "파노라마 선루프") return false;
    if (state.brandName === "KGM" && state.carName === "티볼리" && isTwoTonePaint(paint) && item?.name === "세이프티 선루프") return false;
    if (state.brandName === "기아" && ["셀토스", "셀토스 하이브리드"].includes(state.carName) && isTwoTonePaint(paint) && item?.name === "파노라마 선루프") return false;
    return !item?.allowedPaintNames || item.allowedPaintNames.includes(paint?.name);
  }

  function getOptionSelectionBlockReason(item, selectedIds, options = getCurrentTrimOptions()) {
    if (!isOptionAvailableForPaint(item) && !item.allowedPaintNames) {
      return "투톤 외장색과 동시에 선택할 수 없습니다.";
    }
    if (item.allowedPaintNames && !item.allowedPaintNames.includes(currentPaint()?.name)) {
      return item.blockedNote || `${item.allowedPaintNames.join(", ")}에서 선택할 수 있습니다.`;
    }
    if (item.requiredForTrim) return item.requiredPaintNames ? "선택한 외장 색상에 자동 적용되는 품목입니다." : "이 세부모델에 필수로 적용되는 유료 품목입니다.";
    const owner = getOptionPackageOwner(item, selectedIds, options);
    if (owner) return `${owner.name}에 포함된 품목입니다. 패키지에서 선택을 해제해 주세요.`;
    const requiredOwner = getOptionRequiredOwner(item, selectedIds, options);
    if (requiredOwner) return `${requiredOwner.name} 선택에 필요한 품목입니다. 해당 패키지를 먼저 해제해 주세요.`;
    const blockers = (Array.isArray(item.blockedBy) ? item.blockedBy : [])
      .filter(id => selectedIds.has(id));
    if (blockers.length) {
      return item.blockedNote || `${blockers.map(id => options.find(option => option.id === id)?.name || id).join(", ")} 선택 시 중복 선택할 수 없습니다.`;
    }
    const missing = (Array.isArray(item.requires) ? item.requires : [])
      .filter(id => !selectedIds.has(id));
    return missing.length ? item.selectionNote || "필수 옵션을 먼저 선택해 주세요." : "";
  }

  function syncOptionAvailability() {
    const options = getCurrentTrimOptions();
    const selected = getEffectiveOptionIds(new Set(state.selectedOptions || []), options);
    content.querySelectorAll("[data-option-card]").forEach(card => {
      const item = options.find(option => option.id === card.dataset.optionCard);
      if (!item) return;
      const owner = getOptionPackageOwner(item, selected, options);
      const requiredOwner = getOptionRequiredOwner(item, selected, options);
      const reason = item.requiredForTrim || owner || requiredOwner || !selected.has(item.id) ? getOptionSelectionBlockReason(item, selected, options) : "";
      card.classList.toggle("is-condition-disabled", Boolean(reason) && !owner && !requiredOwner);
      card.classList.toggle("is-package-included", Boolean(owner));
      card.setAttribute("aria-disabled", String(Boolean(reason)));
      const price = card.querySelector(".trim-option-card__price");
      if (price) price.textContent = owner ? "패키지 포함" : item.price;
      const note = card.querySelector("[data-option-package-note]");
      if (note) {
        note.hidden = !owner;
        note.textContent = owner ? `${owner.name}에 포함되어 자동 선택되었습니다.` : "";
      }
      const button = card.querySelector("[data-option-toggle]");
      if (button) {
        button.disabled = Boolean(reason);
        button.title = reason;
      }
    });
  }

  function optionStatusLabel(status) {
    const map = {
      "기본 포함": "기본 포함",
      "선택 옵션": "선택 가능",
      "선택 불가": "선택 불가"
    };
    return map[status] || "안내";
  }

  function optionStatusClass(status) {
    const classes = {
      "선택 옵션": "is-available",
      "기본 포함": "is-included",
      "선택 불가": "is-unavailable"
    };
    return classes[status] || "is-unavailable";
  }

  // 각 옵션 항목의 image 필드에 적힌 실제 이미지 파일명을 그대로 사용합니다.
  // 같은 기능이라도 차량·트림마다 다른 사진을 지정할 수 있습니다.
  function getOptionThumbnail(item) {
    const directory = String(OPTION_CONFIG.imageDirectory || "images/option-thumbnails/");
    const configured = String(item?.image || "option-placeholder.svg").trim();
    const path = /\.(?:webp|png|jpe?g|gif|svg)(?:[?#].*)?$/i.test(configured)
      ? configured
      : "option-placeholder.svg";
    const relativePath = /^(?:https?:)?\/\//i.test(path) || path.startsWith("/") || path.startsWith("images/") || path.startsWith("./") || path.startsWith("../")
      ? path
      : `${directory}${path}`;
    const resolved = assetUrl(relativePath);
    try {
      const url = new URL(resolved, document.baseURI);
      const version = String(item?.imageVersion || OPTION_CONFIG.imageVersion || "");
      if (version) url.searchParams.set("v", version);
      return url.href;
    } catch (error) {
      return resolved;
    }
  }

  // 데스크탑 트림 팝업이 열린 동안에는 배경 페이지의 휠 스크롤을 막습니다.
  // overflow 잠금만 사용하므로 현재 페이지 스크롤 위치가 그대로 유지됩니다.
  function setTrimBackgroundScrollLock(locked) {
    document.documentElement.classList.toggle("trim-detail-scroll-locked", locked);
    document.body.classList.toggle("trim-detail-scroll-locked", locked);
  }

  // 트림별 설명(그랜저 포함)은 js/trim-reference-data.js에서 일괄 관리합니다.
  // 팝업 공통 로직은 이 파일에서 처리합니다.
  function openTrimDetailModal(trimName) {
    if (!trimName || state.step !== 2 || !state.trim) return;
    const modelGroup = currentVehicle()?.detailModels?.find(group => group.name === state.trim);
    if (!modelGroup || !modelGroup.trims.includes(trimName) || !isTrimAvailableForPaint(trimName)) return;

    // 팝업 일시 중단: 현재 트림을 바로 확정하고 기존 선택 UI를 갱신합니다.
    // 이 경로에서는 모달·모바일 히스토리·트림 설명 데이터를 사용하지 않습니다.
    if (!ENABLE_TRIM_DETAIL_POPUP) {
      pendingSubTrim = trimName;
      commitTrimSelection();
      return;
    }

    const descriptionKey = [state.brandName, state.carName, state.trim, trimName].join("|");
    // 차종 단위 공통 이미지 대신 반드시 차종 + 실제 선택한 트림을 기준으로 매핑합니다.
    // 확인된 기본 사양이 아닐 때는 자료에 없는 업그레이드를 사실로 안내하지 않습니다.
    const referenceKey = [state.brandName, state.carName, trimName].join("|");
    const referenceGroupKey = [state.brandName, state.carName, state.trim, trimName].join("|");
    const registeredDetail = window.AutoGenieTrimReference?.[descriptionKey]
      || window.AutoGenieTrimReference?.[referenceGroupKey]
      || window.AutoGenieTrimReference?.[referenceKey]
      || null;
    const compareTitle = document.getElementById("trimDetailCompareTitle");
    const comparisonSection = document.getElementById("trimDetailComparison");
    const inheritedList = document.getElementById("trimDetailInheritedList");
    const addedList = document.getElementById("trimDetailAddedList");
    const comparisonFoot = document.getElementById("trimDetailComparisonFoot");
    const inheritedTitle = document.getElementById("trimDetailInheritedTitle");
    const addedTitle = document.getElementById("trimDetailAddedTitle");
    const upgrade = registeredDetail?.upgrade;
    const hasComparison = Boolean(upgrade && Array.isArray(registeredDetail?.inheritedHighlights));
    // 기아 5개 차종의 비교 목록은 검수 미완료 상태라도 숨기지 않습니다.
    // verified:false 자체는 유지하여 기본 적용 확인 완료로 오인하지 않게 합니다.
    const showPendingKiaUpgrade = state.brandName === "기아"
      && ["셀토스 하이브리드", "스포티지 하이브리드", "쏘렌토 하이브리드", "카니발", "카니발 하이브리드"].includes(state.carName)
      && Array.isArray(upgrade?.items)
      && upgrade.items.length > 0;

    if (comparisonSection && inheritedList && addedList && comparisonFoot && inheritedTitle && addedTitle) {
      comparisonSection.hidden = !hasComparison;
      if (!hasComparison) comparisonSection.classList.remove("trim-detail-modal__comparison--pending");
      inheritedList.replaceChildren();
      addedList.replaceChildren();

      if (hasComparison) {
        const isUnverified = upgrade.verified === false;
        const inheritedGroup = inheritedList.closest(".trim-detail-modal__comparison-group");
        const addedBadge = comparisonSection.querySelector(".trim-detail-modal__upgrade-badge");
        if (inheritedGroup) inheritedGroup.hidden = !registeredDetail.inheritedHighlights.length;
        // 검수 중인 5개 차종도 비교 목록이 있으면 UPGRADE 영역을 표시합니다.
        if (addedBadge) addedBadge.hidden = isUnverified && !showPendingKiaUpgrade;
        inheritedTitle.textContent = `${upgrade.previous}에서 이어지는 주요 사양`;
        addedTitle.textContent = isUnverified && !showPendingKiaUpgrade
          ? (upgrade.label || "사양 비교 확인 필요")
          : trimName.includes("블랙 잉크")
            ? "달라지는 디자인 포인트"
            : "새로 추가된 기능";

        registeredDetail.inheritedHighlights.forEach(label => {
          const li = document.createElement("li");
          const marker = document.createElement("span");
          marker.className = "trim-detail-modal__check";
          marker.setAttribute("aria-hidden", "true");
          marker.textContent = "✓";
          const txt = document.createElement("span");
          txt.textContent = label;
          li.append(marker, txt);
          inheritedList.append(li);
        });

        upgrade.items.forEach(label => {
          const li = document.createElement("li");
          const marker = document.createElement("span");
          marker.className = isUnverified
            ? "trim-detail-modal__check"
            : "trim-detail-modal__check trim-detail-modal__check--plus";
          marker.setAttribute("aria-hidden", "true");
          marker.textContent = isUnverified ? "✓" : "+";
          const txt = document.createElement("span");
          txt.textContent = label;
          li.append(marker, txt);
          addedList.append(li);
        });
        if (isUnverified && !upgrade.items.length) {
          const li = document.createElement("li");
          li.className = "trim-detail-modal__comparison-pending";
          li.textContent = "제공된 자료에서 이 트림의 추가 기본 사양을 확인할 수 없습니다.";
          addedList.append(li);
        }
        // 5개 기아 차종의 검수 중 비교자료는 안내 문구를 유지하되, 기존 파란색 UPGRADE 스타일을 사용합니다.
        // (pending 클래스를 붙이면 CSS가 제목과 배경을 회색으로 덮어씁니다.)
        comparisonSection.classList.toggle("trim-detail-modal__comparison--pending", isUnverified && !showPendingKiaUpgrade);
        comparisonFoot.textContent = (upgrade.note || "이전 트림의 기본 사양을 포함합니다.")
          + (isUnverified && showPendingKiaUpgrade
            ? " ※ 위 추가·변경 사양은 현재 기본 적용 검수 중입니다. 제조사 가격표에서 트림별 기본품목·선택품목을 반드시 확인해 주세요."
            : "");
      }
    }

    if (compareTitle) compareTitle.textContent = hasComparison
      ? "주요 사양"
      : registeredDetail?.featureStatus === "optional" ? "선택 가능한 기능"
      : registeredDetail?.referenceOnly ? "트림 적용 확인이 필요한 참고 기능"
      : registeredDetail ? "주요 기본 사양" : "트림별로 달라질 수 있는 부분";
    const defaultHighlights = [
      "기본 포함 사양: 안전·편의 기능 등의 구성",
      "선택 가능 옵션: 추가할 수 있는 옵션과 패키지",
      "차량 가격: 트림 및 선택 옵션에 따른 견적 차이"
    ];

    // 텍스트 노드로 넣어 트림명에 특수문자가 있어도 HTML로 해석되지 않게 합니다.
    document.getElementById("trimDetailVehicle").textContent =
      `${state.brandName} ${state.carName} · ${state.trim}`;
    document.getElementById("trimDetailModalTitle").textContent = trimName;

    // 차량 외관 대표 이미지는 사용하지 않고, 검증된 트림별 '핵심 기능' 이미지만 표시합니다.
    // 미등록 트림은 이미지 블록 자체를 숨겨 잘못된 옵션을 안내하지 않도록 합니다.
    // 등록 예시: window.AutoGenieTrimReference["브랜드|차량|세부모델|트림"].featureImage
    const trimVisual = document.getElementById("trimDetailVisual");
    const trimImage = document.getElementById("trimDetailImage");
    const trimFeatureName = document.getElementById("trimDetailFeatureName");
    const trimImageCaption = document.getElementById("trimDetailImageCaption");
    const featureLabel = document.getElementById("trimDetailFeatureLabel");
    if (featureLabel) featureLabel.textContent =
      registeredDetail?.featureStatus === "added" ? "이번 트림부터 기본 적용되는 기능"
      : registeredDetail?.featureStatus === "standard" ? "트림 기본 적용 기능"
      : registeredDetail?.featureStatus === "optional" ? "이 트림에서 선택 가능한 기능"
      : registeredDetail?.referenceOnly ? "차종 참고 기능" : "대표 핵심 기능";
    if (trimVisual && trimImage && trimFeatureName && trimImageCaption) {
      trimVisual.hidden = true;
      trimImage.onerror = null;
      trimImage.removeAttribute("src");
      trimImage.alt = "";
      const featureImage = registeredDetail?.featureImage;
      if (featureImage && registeredDetail.featureTitle) {
        trimFeatureName.textContent = registeredDetail.featureTitle;
        trimImage.alt = registeredDetail.featureAlt || `${state.carName}의 ${registeredDetail.featureTitle} 기능 참고 이미지`;
        trimImageCaption.textContent = registeredDetail.featureCaption || "기능 설명을 위한 이미지입니다. 실제 적용 사양은 연식과 옵션에 따라 달라질 수 있습니다.";
        trimImage.classList.toggle("trim-detail-modal__image--contain", registeredDetail.featureImageDisplay === "contain");
        trimImage.onerror = () => { trimVisual.hidden = true; };
        trimImage.src = assetUrl(featureImage);
        trimVisual.hidden = false;
      } else {
        trimFeatureName.textContent = "";
        trimImageCaption.textContent = "";
      }
    }

    document.getElementById("trimDetailModalSummary").textContent = registeredDetail?.summary ||
      `‘${trimName}’ 트림은 선택한 차량의 세부 등급이에요. 같은 차량이라도 트림에 따라 기본 제공되는 사양과 선택 가능한 옵션이 달라질 수 있어요.`;

    const noticeText = document.querySelector(".trim-detail-modal__notice p");
    if (noticeText) noticeText.textContent = registeredDetail?.featureStatus === "optional"
      ? "이 기능은 제공된 대표 차량 구성에서 선택 가능한 옵션으로 확인됐습니다. 실제 주문 가능 여부와 가격은 연식·엔진·패키지에 따라 달라질 수 있습니다."
      : registeredDetail?.referenceOnly
        ? "이 이미지는 해당 차종의 참고 기능이며, 현재 선택한 트림에서 새로 추가되거나 기본 제공된다는 뜻은 아닙니다. 정확한 적용 여부는 연식·세부모델별 사양표를 확인해 주세요."
        : "기본 사양과 선택 옵션은 차량, 연식, 세부모델에 따라 달라질 수 있습니다. 정확한 구성은 상담 시 확인해 주세요.";
    const highlightList = document.getElementById("trimDetailHighlights");
    highlightList.replaceChildren();
    highlightList.hidden = hasComparison;
    const highlights = Array.isArray(registeredDetail?.highlights) && registeredDetail.highlights.length
      ? registeredDetail.highlights
      : defaultHighlights;
    if (!hasComparison) {
      highlights.forEach(item => {
        const li = document.createElement("li");
        const marker = document.createElement("span");
        marker.className = "trim-detail-modal__check";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = "✓";
        const text = document.createElement("span");
        text.textContent = item;
        li.append(marker, text);
        highlightList.append(li);
      });
    }

    pendingSubTrim = trimName;
    if (trimDetailModal?.showModal) {
      // 히스토리와 선택값이 뒤섞이지 않도록 모바일에서만 별도 화면 이력을 생성합니다.
      if (window.matchMedia("(max-width: 768px)").matches) {
        rememberWizardStep();
        window.history.pushState(
          { ...(window.history.state || {}), [TRIM_DETAIL_HISTORY_KEY]: true }, "", window.location.href
        );
        trimDetailHistoryActive = true;
      }
      trimDetailModal.showModal();
      setTrimBackgroundScrollLock(true);
      // 최초 진입 시 닫기 버튼에 포커스 테두리가 생기지 않도록 제목으로 포커스를 이동합니다.
      document.getElementById("trimDetailModalTitle")?.focus({ preventScroll: true });
      // 이전 트림의 스크롤 위치가 남지 않도록 상세 내용을 처음부터 보여줍니다.
      trimDetailModal.querySelector(".trim-detail-modal__body")?.scrollTo(0, 0);
    } else {
      // dialog 미지원 브라우저에서도 확인 전 자동 선택은 하지 않습니다.
      if (window.confirm(`${state.brandName} ${state.carName} - ${state.trim} / ${trimName}\n이 트림을 선택하시겠습니까?`)) {
        commitTrimSelection();
      } else {
        pendingSubTrim = "";
      }
    }
  }

  function commitTrimSelection() {
    const selected = pendingSubTrim;
    if (!selected || state.step !== 2 || !state.trim) return;
    // 선택한 트림이 현재 차량/세부모델에 실제 존재하는지 다시 확인합니다.
    const group = currentVehicle()?.detailModels?.find(item => item.name === state.trim);
    if (!group?.trims.includes(selected) || !isTrimAvailableForPaint(selected)) return;

    // 중요: 팝업을 닫기 전에 STEP 02의 실제 선택값을 먼저 확정합니다.
    // 이후 렌더·뒤로가기 이벤트에서 선택 전 상태로 복원되지 않도록 합니다.
    state.subTrim = selected;
    state.selectedOptions = [];
    state.openOptionInfoId = "";
    pendingSubTrim = "";
    render();
    showValidation("");
    rememberWizardStep();
    if (trimDetailModal?.open) trimDetailModal.close();
    // 선택 확정 직후의 목록 스크롤이 정상 작동하도록 먼저 잠금을 해제합니다.
    setTrimBackgroundScrollLock(false);

    // 해당 트림의 선택 표시(라디오·active)가 보이도록 목록으로 돌아갑니다.
    scrollToNextSelection('[data-option-section="sub-trim"]', "start");
  }

  confirmTrimSelectionButton?.addEventListener("click", commitTrimSelection);
  trimDetailModal?.querySelectorAll("[data-trim-close]").forEach(button => {
    button.addEventListener("click", () => trimDetailModal.close());
  });
  trimDetailModal?.addEventListener("click", event => {
    // 팝업 바깥의 어두운 배경을 클릭하면 취소합니다.
    if (event.target === trimDetailModal) trimDetailModal.close();
  });
  trimDetailModal?.addEventListener("close", () => {
    setTrimBackgroundScrollLock(false);
    // 취소는 기존 선택 유지, 확정은 이미 commitTrimSelection에서 선택 반영.
    pendingSubTrim = "";
    if (trimDetailHistoryActive && !trimDetailHistoryExitPending) {
      trimDetailHistoryExitPending = true;
      window.history.back();
    }
  });

  function updateReviewPlacement() {
    if (!reviewSection || !reviewParking) return;

    const shouldShowReview = state.step === 1 && !state.brandName;
    const slot = content.querySelector("[data-review-slot]");
    reviewSection.hidden = !shouldShowReview;

    if (shouldShowReview && slot) {
      slot.appendChild(reviewSection);
      window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
      return;
    }

    reviewParking.appendChild(reviewSection);
  }



  function resetSelectionsAfterVehicleChange() {
    // 차량이 달라지면 이전 차량에 종속된 이후 단계의 선택값을 모두 비웁니다.
    state.trim = "";
    state.subTrim = "";
    state.selectedOptions = [];
    state.openOptionInfoId = "";
    state.usage = "";
    resetRentalConditions();
    state.initialCost = "";
    state.paymentAmount = "";
    state.installmentTerm = "";
    state.subsidyRegion = "";
    state.customerName = "";
    state.customerPhone = "";
    state.contactMethod = "";
    state.submitted = false;
    state.blockedSubmission = false;

    // 다시 1단계부터 완료해야 다음 단계 탭을 열 수 있도록 합니다.
    state.maxReachedStep = 1;
  }

  function currentBrands() {
    return brands.filter(brand => brand.market === DEFAULT_MARKET);
  }

  function getBrandLogoPath(brandName) {
    const logoMap = {
      "현대": "./images/logo/bk_uniform/hyundai.svg",
      "제네시스": "./images/logo/bk_uniform/genesis.svg",
      "기아": "./images/logo/bk_uniform/kia.svg",
      "KGM": "./images/logo/bk_uniform/kgm.svg",
      "르노": "./images/logo/bk_uniform/renault.svg",
      "쉐보레": "./images/logo/bk_uniform/chevrolet.svg",
      "BMW": "./images/logo/bk_uniform/bmw.svg",
      "벤츠": "./images/logo/bk_uniform/benz.svg",
      "아우디": "./images/logo/bk_uniform/audi.svg",
      "볼보": "./images/logo/bk_uniform/volvo.svg",
      "테슬라": "./images/logo/bk_uniform/tesla.svg",
      "랜드로버": "./images/logo/bk_uniform/landrover.svg",
      "폭스바겐": "./images/logo/bk_uniform/volkswagen.svg"
    };

    return logoMap[brandName] || "";
  }

  function isLightBrandLogo() {
    return false;
  }

  function currentBrand() {
    return brands.find(brand => brand.name === state.brandName) || null;
  }

  function currentVehicle() {
    const brand = vehicleCatalog.find(item => item.name === state.brandName);
    return brand?.cars.find(car => car.name === state.carName) || null;
  }

  function isElectricVehicle() {
    const carName = state.carName || "";
    const electricNames = [
      // 현대
      "아이오닉5",
      "아이오닉6",
      "아이오닉9",
      "캐스퍼 일렉트릭",
      "코나 일렉트릭",
      "포터2 일렉트릭",

      // 제네시스
      "일렉트리파이드 G80",
      "GV60",
      "일렉트리파이드 GV70",

      // 기아
      "EV3",
      "EV4",
      "EV5",
      "EV6",
      "EV9",
      "PV5 카고",
      "니로 EV",
      "레이 EV",

      // KGM
      "무쏘 EV",
      "토레스 EVX",

      // BMW
      "i4",
      "i5",
      "i7",
      "iX1",
      "iX2",
      "iX3",
      "IX",

      // 벤츠
      "EQA",
      "EQB",
      "EQE",
      "EQS",
      "마이바흐 EQS",

      // 아우디
      "Q4 e-tron",
      "Q6 e-tron",
      "e-tron",

      // 볼보
      "EX30",
      "EX90",

      // 테슬라
      "모델3",
      "모델Y",
      "모델Y L",

      // 폭스바겐
      "ID.4",
      "ID.5"
    ];

    return electricNames.includes(carName);
  }

  function currentPaints() {
    return currentVehicle()?.paints || [];
  }

  function currentPaint() {
    return currentPaints().find(paint => paint.id === state.paintId || paint.legacyIds?.includes(state.paintId)) || null;
  }

  function paintDisplayName(paint) {
    return paint ? `${paint.name}${paint.trimLabel ? ` (${paint.trimLabel})` : ""}` : "";
  }

  function paintImageTrim(paint = currentPaint()) {
    if (!paint?.trimImages) return "";
    return paint.trimImages[state.subTrim] ? state.subTrim : paint.representativeTrim;
  }

  function paintImagePath(paint = currentPaint()) {
    return paint?.trimImages?.[paintImageTrim(paint)] || paint?.image || "";
  }

  function paintTrimGuideHtml(paint = currentPaint()) {
    if (!shouldShowPaintTrimGuide()) return "";
    if (!paint) return "<span>색상을 선택하면 가능한 트림을 안내합니다.</span>";
    const configurations = getPaintConfigurations(paint);
    if (!configurations.length) return "<span>현재 판매 트림 확인이 필요한 색상입니다.</span>";
    const all = getPaintConfigurations(null);
    const trims = [...new Set(configurations.map(key => key.split("|")[1]))];
    const groups = currentVehicle()?.detailModels || [];
    const variesByModel = groups.some(group => group.trims.some(trim => trims.includes(trim) && !configurations.includes(`${group.name}|${trim}`)));
    const excludedTrims = [...new Set(groups.flatMap(group => group.trims))].filter(trim => !trims.includes(trim));
    const compactExclusion = !variesByModel && trims.length > 3 && excludedTrims.length && excludedTrims.length < trims.length;
    const trimLabel = configurations.length === all.length ? "전체 트림" : compactExclusion ? `${excludedTrims.join(" · ")} 외 전체` : trims.join(" · ");
    const notice = variesByModel ? "세부모델별 적용 트림 확인" : paint.imageNote || (paint.trimImages ? "트림별 차이가 있을 수 있습니다." : "");
    return `<span title="선택 가능: ${trims.join(" · ")}">선택 가능: ${trimLabel}</span>${notice ? `<span>${notice}</span>` : ""}`;
  }

  function getPaintConfigurations(paint = currentPaint()) {
    const all = (currentVehicle()?.detailModels || []).flatMap(group => group.trims.map(trim => `${group.name}|${trim}`));
    if (Array.isArray(paint?.allowedConfigurations)) return all.filter(key => paint.allowedConfigurations.includes(key));
    if (Array.isArray(paint?.allowedTrims)) return all.filter(key => paint.allowedTrims.includes(key.split("|")[1]));
    return all;
  }

  function hasPaintTrimRestrictions() {
    const paints = currentPaints();
    if (paints.length < 2) return false;
    const first = getPaintConfigurations(paints[0]).join("\n");
    return paints.some(paint => getPaintConfigurations(paint).join("\n") !== first);
  }

  function shouldShowPaintTrimGuide() {
    // 모든 차량에서 색상명 아래 선택 가능 트림을 항상 안내합니다.
    return Boolean(currentVehicle());
  }

  function isTrimAvailableForPaint(trim, paint = currentPaint(), modelName = state.trim) {
    if (!paint) return true;
    if (Array.isArray(paint.allowedConfigurations)) {
      return modelName
        ? paint.allowedConfigurations.includes(`${modelName}|${trim}`)
        : paint.allowedConfigurations.some(key => key.split("|")[1] === trim);
    }
    return !paint.allowedTrims || paint.allowedTrims.includes(trim);
  }

  function isModelAvailableForPaint(group, paint = currentPaint()) {
    return Boolean(group?.trims.some(trim => isTrimAvailableForPaint(trim, paint, group.name)));
  }

  function syncTrimWithPaint() {
    const paint = currentPaint();
    if (paint) state.paintId = paint.id;
    if (!paint || (!paint.allowedTrims && !paint.allowedConfigurations)) return;
    if (!getPaintConfigurations(paint).length) {
      state.trim = "";
      state.subTrim = "";
      state.selectedOptions = [];
      state.openOptionInfoId = "";
      state.maxReachedStep = Math.min(state.maxReachedStep, 1);
      if (state.step > 1) state.step = 1;
      return;
    }
    const group = currentVehicle()?.detailModels?.find(item => item.name === state.trim);
    const incompatibleModel = state.trim && !isModelAvailableForPaint(group);
    const incompatibleTrim = state.subTrim && !isTrimAvailableForPaint(state.subTrim);
    if (incompatibleModel) state.trim = "";
    const incompleteSelection = state.step >= 3 && (!state.trim || !state.subTrim);
    if (incompatibleModel || incompatibleTrim || incompleteSelection) {
      state.subTrim = "";
      state.selectedOptions = [];
      state.openOptionInfoId = "";
      state.maxReachedStep = Math.min(state.maxReachedStep, 2);
      if (state.step >= 3) state.step = 2;
    }
    const options = getCurrentTrimOptions();
    state.selectedOptions = (state.selectedOptions || []).filter(id => {
      const option = options.find(item => item.id === id);
      return option && isOptionAvailableForPaint(option, paint);
    });
  }

  function isTwoTonePaint(paint) {
    return /투톤/.test(paint?.name || "");
  }

  function paintSwatchStyle(paint) {
    const swatchBackground = isTwoTonePaint(paint)
      ? `linear-gradient(90deg, ${paint.hex} 0 50%, ${paint.roofHex || "#17191c"} 50% 100%)`
      : paint.hex;

    return `background:${swatchBackground};border-color:${paint.border}`;
  }


  function currentCarImage() {
    const paints = currentPaints();
    const selectedPaint = currentPaint();
    const imagePath = paintImagePath(selectedPaint || paints[0]) || fallbackImage;
    return assetUrl(imagePath);
  }

  function getCarPreviewImage(brandName, carName) {
    const brand = vehicleCatalog.find(item => item.name === brandName);
    const car = brand?.cars.find(item => item.name === carName);
    const preview = window.AUTOGENIE_VEHICLE_PREVIEW;
    const paintId = preview?.enabled === true ? preview.byCar?.[`${brandName}|${carName}`] : "";
    const paint = car?.paints?.find(item => item.id === paintId) || car?.paints?.[0];
    const imagePath = paint?.image || fallbackImage;
    const imageUrl = assetUrl(imagePath);
    if (preview?.enabled !== true || !preview.imageVersion) return imageUrl;
    const url = new URL(imageUrl, projectRootUrl);
    url.searchParams.set("preview", preview.imageVersion);
    return url.href;
  }

  function ensureSelection() {
    state.market = DEFAULT_MARKET;

    const list = currentBrands();

    if (state.brandName && !list.some(brand => brand.name === state.brandName)) {
      state.brandName = "";
      state.carName = "";
    }

    const brand = currentBrand();

    if (brand && state.carName && !brand.cars.includes(state.carName)) {
      state.carName = "";
      state.paintId = "";
    }

    if (currentPaint()) state.paintId = currentPaint().id;
    if (state.paintId && !currentPaint()) {
      state.paintId = "";
    }
  }

  function selectedVehicleHtml() {
    const brand = currentBrand();
    const paint = currentPaint();

    if (!brand || !state.carName) return "";

    return `
      <div class="selected-vehicle">
        <img src="${currentCarImage()}" alt="${brand.name} ${state.carName}">
        <div>
          <small>선택 차량</small>
          <strong>${brand.name} ${state.carName}</strong>
          <span class="selected-vehicle-paint">${paintDisplayName(paint) || "상담 후 결정"}</span>
          ${paint?.trimImages ? `<span class="selected-vehicle-image-note">${paintImageTrim(paint)} ${paint.trimImages[state.subTrim] ? "트림 이미지" : "기준 이미지"}</span>` : paint?.imageNote ? `<span class="selected-vehicle-image-note">${paint.imageNote}</span>` : ""}
          ${state.trim || state.subTrim ? `<span class="selected-vehicle-trim">${state.trim}${state.subTrim ? ` · ${state.subTrim}` : ""}</span>` : ""}
        </div>
      </div>
    `;
  }

  function renderStepOne() {
    ensureSelection();
    const brand = currentBrand();
    const paint = currentPaint();
    const paints = currentPaints();
    const useOwnBackground = Boolean(brand?.ownBackground && state.carName);
    // 현재 월 기준 외장 색상 할인 안내 (최대 10%)
    const discountMonth = getCurrentDiscountMonth();
    const discountRate = 10;

    const carTitleMarkup = `<div class="wizard-car-title ${useOwnBackground ? "wizard-car-title--overlay" : ""}">
        <div>
          <small>${brand ? brand.short : "SELECT VEHICLE"}</small>
          <strong>${state.carName || "차량을 선택해 주세요"}</strong>
        </div>
      </div>`;

    const carImageMarkup = state.carName
      ? useOwnBackground
        ? `${carTitleMarkup}
          <div class="wizard-car-image wizard-car-image--full">
            <img src="${currentCarImage()}" alt="${state.brandName} ${state.carName} ${paint ? paint.name : ""}">
          </div>`
        : `${carTitleMarkup}
          <div class="wizard-car-image wizard-car-image--staged">
            <div class="wizard-car-stage-bg" aria-hidden="true"></div>
            <img src="${currentCarImage()}" alt="${state.brandName} ${state.carName} ${paint ? paint.name : ""}">
          </div>`
      : `${carTitleMarkup}
        <div class="wizard-car-image">
          <div class="vehicle-empty-visual">차량 선택 후 이미지가 표시됩니다.</div>
        </div>`;

    return `
      <div class="wizard-step step-one">
        <div class="step-heading">
          <span>STEP 01</span>
          <h2>원하는 차량을 선택해 주세요.</h2>
          <p>브랜드와 차량, 외장 색상을 순서대로 선택할 수 있습니다.</p>
        </div>

        <fieldset class="option-block" data-option-section="brand">
          <legend><b>1</b> 브랜드 선택</legend>
          <div class="wizard-brand-grid">
            ${currentBrands().map(item => {
              const brandLogoPath = getBrandLogoPath(item.name);

              return `
              <button class="${item.name === state.brandName ? "active" : ""}" type="button" data-brand="${item.name}">
                ${brandLogoPath ? `
                  <span class="brand-logo-box ${isLightBrandLogo(item.name) ? "is-light-logo" : ""}">
                    <img src="${brandLogoPath}" alt="${item.name} 로고">
                  </span>
                  <span class="brand-label">${item.name}</span>
                ` : `
                  <small>${item.short}</small>
                  <span class="brand-label">${item.name}</span>
                `}
              </button>
            `;
            }).join("")}
          </div>
        </fieldset>

        <fieldset class="option-block ${!state.brandName ? "is-disabled-block sequential-hidden" : ""}" data-option-section="car">
          <legend><b>2</b> 차량 선택</legend>
          ${brand ? `
            <div class="vehicle-card-list" id="carCardList">
              ${brand.cars.map(car => `
                <button class="vehicle-card-item ${car === state.carName ? "active" : ""}" type="button" data-car-card="${car}" data-brand="${state.brandName}" aria-pressed="${car === state.carName ? "true" : "false"}">
                  <span class="vehicle-card-item__info">
                    <span class="vehicle-card-item__name">${car}</span>
                    ${getVehicleDiscountBadges(state.brandName, car)}
                  </span>
                  <span class="vehicle-card-item__thumb">
                    <img src="${getCarPreviewImage(state.brandName, car)}" alt="${state.brandName} ${car}">
                  </span>
                </button>
              `).join("")}
            </div>
          ` : `<p class="empty-selection-guide">브랜드를 먼저 선택해 주세요.</p>`}
        </fieldset>

        <div class="wizard-car-card car-adjust ${!state.carName ? "is-empty sequential-hidden" : ""} ${brand?.ownBackground ? "has-own-background" : ""} ${state.brandName === "테슬라" ? "is-tesla" : ""} ${state.brandName === "제네시스" ? "is-genesis" : ""} ${state.brandName === "기아" ? "is-kia" : ""} ${state.brandName === "기아" && state.carName === "봉고3" ? "is-kia-bongo3" : ""}" data-brand="${state.brandName || ""}" data-car="${state.carName || ""}">
          ${carImageMarkup}

          <div class="paint-block ${!state.carName ? "is-disabled-block" : "has-monthly-discount"} ${shouldShowPaintTrimGuide() ? "has-trim-guide" : ""}" data-option-section="paint">
            <div class="paint-label">
              <span class="paint-label-title"><b>3</b> 외장 색상${state.carName ? `<em>${paints.length}개</em>` : ""}</span>
              ${state.carName ? `<small class="paint-swipe-guide">좌우로 넘겨보세요</small>` : ""}
            </div>
            ${state.carName ? `
              <div class="wizard-paints">
                ${paints.map(item => `
                  <button class="${item.id === state.paintId ? "active" : ""}" type="button"
                    data-paint="${item.id}" aria-label="${paintDisplayName(item)}" title="${paintDisplayName(item)}" aria-pressed="${item.id === state.paintId ? "true" : "false"}">
                    <i style="${paintSwatchStyle(item)}"></i>
                  </button>
                `).join("")}
              </div>
              <div class="chosen-paint">
                <strong>${paintChoiceHtml(paint)}</strong>
                ${shouldShowPaintTrimGuide() ? `<div class="paint-trim-guide" data-paint-trim-guide>${paintTrimGuideHtml(paint)}</div>` : ""}
              </div>
              <div class="monthly-discount-sticker" role="note" aria-label="${discountMonth}월 할인율 최대 ${discountRate}%">
                <img class="monthly-discount-sticker__megaphone" src="images/discount-megaphone.png?v=20261028-match-ref-02" alt="" aria-hidden="true" width="52" height="64">
                <div class="monthly-discount-sticker__pill">
                  <span class="monthly-discount-sticker__month">${discountMonth}월 할인율</span>
                  <div class="monthly-discount-sticker__details">
                    <span class="monthly-discount-sticker__max">최대</span>
                    <strong class="monthly-discount-sticker__rate">${discountRate}%</strong>
                  </div>
                </div>
              </div>
            ` : `<p class="empty-selection-guide">차량을 먼저 선택해 주세요.</p>`}
          </div>
        </div>

        <div class="review-slot" data-review-slot></div>

        <p class="validation-message" id="validationMessage"></p>
      </div>
    `;
  }

  function renderStepTwo() {
    const vehicle = currentVehicle();
    const modelGroups = Array.isArray(vehicle?.detailModels) ? vehicle.detailModels : [];

    return `
      <div class="wizard-step step-two">
        ${currentPaint()?.trimImages ? selectedVehicleHtml() : ""}
        <div class="step-heading">
          <span>STEP 02</span>
          <h2>세부 모델을 선택해 주세요.</h2>
          <p>원하는 엔진과 트림을 차례대로 선택해 주세요.</p>
        </div>

        <fieldset class="option-block no-gap" data-option-section="engine-model">
          <legend><b>1</b> 세부모델 선택</legend>

          <div class="engine-model-list">
            ${modelGroups.length ? modelGroups.map(group => {
              const isActive = group.name === state.trim;
              const isModelAvailable = isModelAvailableForPaint(group);

              return `
                <section class="engine-model-card ${isActive ? "active" : ""}">
                  <button class="engine-model-main" type="button" data-engine-model="${group.name}" ${!isModelAvailable ? 'disabled aria-disabled="true"' : ''}>
                    <span class="model-selection-label">
                      <strong>${group.name}</strong>
                      ${!isModelAvailable ? '<span class="paint-unavailable-note">선택한 색상은 해당 트림을 선택 할 수 없습니다.</span>' : ''}
                    </span>
                    <span class="radio-ui ${isActive ? "checked" : ""}" aria-hidden="true"></span>
                  </button>

                  ${isActive ? `
                    <div class="sub-trim-list" data-option-section="sub-trim">
                      ${group.trims.map(item => {
                        const isTrimAvailable = isTrimAvailableForPaint(item, currentPaint(), group.name);
                        return `
                        <button class="sub-trim-item ${item === state.subTrim ? "active" : ""}" type="button" data-sub-trim="${item}" ${!isTrimAvailable ? 'disabled aria-disabled="true"' : ''} ${ENABLE_TRIM_DETAIL_POPUP ? 'aria-haspopup="dialog" aria-controls="trimDetailModal"' : ''} aria-pressed="${item === state.subTrim}">
                          <span class="radio-ui ${item === state.subTrim ? "checked" : ""}" aria-hidden="true"></span>
                          <span class="model-selection-label">
                            <strong>${item}</strong>
                            ${!isTrimAvailable ? '<span class="paint-unavailable-note">선택한 색상은 해당 트림을 선택 할 수 없습니다.</span>' : ''}
                          </span>
                        </button>
                      `; }).join("")}
                    </div>
                  ` : ""}
                </section>
              `;
            }).join("") : `<p class="empty-selection-guide">이 차량의 세부모델이 아직 등록되지 않았습니다.</p>`}
          </div>
        </fieldset>

        <p class="validation-message" id="validationMessage"></p>
      </div>
    `;
  }


  // 문자(+, ✓) 대신 SVG를 사용해 선택 상태와 관계없이 원 안의 정렬이 동일하도록 합니다.
  function renderTrimOptionActionIcon(selected) {
    const path = selected
      ? '<path d="M5 10l3.5 3.5L15 6.5" />'
      : '<path d="M10 4v12M4 10h12" />';
    return `<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  }

  function renderStepThree() {
    const options = getCurrentTrimOptions();
    const layout = getCurrentOptionLayout();
    const choiceCategories = getCurrentOptionCategories("선택 옵션");
    const includedCategories = getCurrentOptionCategories("기본 포함");
    const availableCategories = [...new Set([...choiceCategories, ...includedCategories])]
      .filter(category => category === "전체" || options.some(item => item.category === category));
    const selectedIds = getEffectiveOptionIds(new Set(state.selectedOptions || []), options);
    let initialVisibleCount = 0;

    return `
      <div class="wizard-step step-three-options" data-brand="${state.brandName || ""}">
        ${selectedVehicleHtml()}
        <div class="step-heading">
          <span>STEP 03</span>
          <h2>옵션을 선택해 주세요.</h2>
          <p>선택한 트림에 기본 포함된 사양과 추가할 수 있는 옵션을 확인하세요.</p>
        </div>

        ${layout.referenceNotice ? `<p class="trim-option-reference-note" role="note">${layout.referenceNotice}</p>` : ""}
        <div class="trim-option-tabs" role="group" aria-label="옵션 구분">
          <button type="button" class="is-active" data-option-tab="선택 옵션" aria-pressed="true" aria-controls="trimOptionGrid">${layout.labels?.["선택 옵션"] || "선택 옵션"}</button>
          <button type="button" data-option-tab="기본 포함" aria-pressed="false" aria-controls="trimOptionGrid">${layout.labels?.["기본 포함"] || "기본 포함 옵션"}</button>
        </div>
        <div class="trim-option-category-nav" data-option-category-nav hidden>
          <div id="trimOptionCategories" class="trim-option-categories" data-option-categories role="group" aria-label="옵션 카테고리">
            ${availableCategories.map(category => `<button type="button" class="${category === "전체" ? "is-active" : ""}" data-option-category="${category}" aria-pressed="${category === "전체"}" aria-controls="trimOptionGrid">${category}</button>`).join("")}
          </div>
          <button type="button" class="trim-option-category-arrow is-prev" data-option-category-scroll="-1" aria-label="이전 카테고리 보기" aria-controls="trimOptionCategories" hidden><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m10 4-4 4 4 4"/></svg></button>
          <button type="button" class="trim-option-category-arrow is-next" data-option-category-scroll="1" aria-label="다음 카테고리 보기" aria-controls="trimOptionCategories" hidden><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 4 4 4-4 4"/></svg></button>
        </div>
        <section id="trimOptionGrid" class="trim-option-grid" data-option-section="trim-option-grid" aria-label="선택 옵션">
          ${options.length ? options.map(item => {
            const isSelected = selectedIds.has(item.id);
            const isIncluded = item.status === "기본 포함";
            const isSpecification = isIncluded && Array.isArray(item.features);
            if (isSpecification) {
              return `
                <details class="trim-specification" data-option-group="기본 포함" data-option-item-category="${item.category}" hidden>
                  <summary>
                    <strong>${item.name}</strong>
                    <span class="trim-specification__count">${item.features.length}개 항목</span>
                    <svg class="trim-specification__arrow" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>
                  </summary>
                  <ul>${item.features.map(feature => `<li>${feature}</li>`).join("")}</ul>
                </details>
              `;
            }
            const isSelectable = item.status === "선택 옵션";
            const owner = getOptionPackageOwner(item, selectedIds, options);
            const requiredOwner = getOptionRequiredOwner(item, selectedIds, options);
            const blockReason = isSelectable && (owner || requiredOwner || !isSelected) ? getOptionSelectionBlockReason(item, selectedIds, options) : "";
            const initiallyHidden = isIncluded || ++initialVisibleCount > OPTION_PREVIEW_COUNT;
            const badge = !isIncluded && item.highlight ? "Best" : "";
            return `
              <article class="trim-option-card ${optionStatusClass(item.status)} ${item.showDetails ? "has-details" : ""} ${item.isPaintSurcharge ? "is-paint-surcharge" : ""} ${item.textOnly ? "is-text-only" : ""} ${isSelected ? "is-selected" : ""} ${owner ? "is-package-included" : blockReason && !requiredOwner ? "is-condition-disabled" : ""}" data-option-group="${isIncluded ? "기본 포함" : "선택 옵션"}" data-option-item-category="${availableCategories.includes(item.category) ? item.category : ""}" ${initiallyHidden ? "hidden" : ""} ${isSelectable ? `data-option-card="${item.id}" aria-disabled="${Boolean(blockReason)}"` : ""}>
                ${item.textOnly ? "" : `<div class="trim-option-card__thumb">
                  <img src="${getOptionThumbnail(item)}" alt="" loading="lazy" decoding="async">
                  ${badge ? `<span class="trim-option-card__badge">${badge}</span>` : ""}
                </div>`}
                <div class="trim-option-card__body">
                  <div class="trim-option-card__title-row">
                    <strong title="${item.name}">${item.cardTitle || item.name}</strong>
                    ${item.showDetails ? `<button type="button" class="trim-option-card__details" data-option-info-toggle="${item.id}" aria-label="${item.name} 구성 및 상세 정보" aria-haspopup="dialog"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="8" stroke="#8b95a1" stroke-width="1"/><path d="M9 5v5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="9" cy="12.5" r="0.7" fill="currentColor" stroke="none"/></svg></button>` : ""}
                  </div>
                  ${item.selectionNote ? `<p class="trim-option-card__condition">${item.selectionNote}</p>` : ""}
                  ${isSelectable && !item.showDetails ? `<p class="trim-option-card__condition" data-option-package-note ${owner ? "" : "hidden"}>${owner ? `${owner.name}에 포함되어 자동 선택되었습니다.` : ""}</p>` : ""}
                  <div class="trim-option-card__footer">
                    <span class="trim-option-card__price">${isIncluded ? "기본 포함" : owner ? "패키지 포함" : item.price}</span>
                    ${isSelectable ? `<button type="button" class="trim-option-card__add ${isSelected ? "is-active" : ""}" data-option-toggle="${item.id}" aria-label="${item.name} ${isSelected ? "선택 취소" : "추가"}" aria-pressed="${isSelected}" ${blockReason ? "disabled" : ""}>${renderTrimOptionActionIcon(isSelected)}</button>` : `<span class="trim-option-card__add is-disabled" aria-label="${optionStatusLabel(item.status)}">${renderTrimOptionActionIcon(isIncluded)}</span>`}
                  </div>
                </div>
              </article>
            `;
          }).join("") : `
            <div class="trim-option-empty">
              <strong>현재 트림의 옵션 정보가 아직 준비되지 않았습니다.</strong>
              <p>옵션을 임의로 추가하지 않고 상담 시 확인하도록 진행할 수 있습니다.</p>
            </div>
          `}
          ${options.length ? `<div class="trim-option-empty" data-option-tab-empty ${options.some(item => item.status !== "기본 포함") ? "hidden" : ""}><strong data-option-tab-empty-message>현재 트림에서 추가로 선택할 수 있는 옵션이 없습니다.</strong></div>` : ""}
        </section>
        <button type="button" class="trim-option-more" data-option-more aria-expanded="false" aria-controls="trimOptionGrid" hidden><span data-option-more-label>옵션 더보기</span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg></button>
        ${options.length ? `<div class="trim-option-selected-count" role="status" aria-live="polite" aria-atomic="true"><p><span>선택한 추가 옵션</span><strong><span data-selected-option-count>${getSelectedOptionObjects().length}</span>개</strong></p><p class="trim-option-selected-total"><span>추가 옵션 합계</span><strong data-selected-option-total>${getSelectedOptionTotalLabel()}</strong></p></div>` : ""}
        <p class="validation-message" id="validationMessage"></p>
      </div>
    `;
  }

  const usageOptions = ["할부 / 일시불", "상담 후 결정", "장기렌트", "리스"];
  const paymentOptions = ["선수금", "일시불", "상담 후 결정"];
  const rentalCostOptions = ["초기비용 0원", "선수금", "보증금", "상담 후 결정"];
  const rentalRateOptions = ["10%", "20%", "30%", "40%"];
  const mileageOptions = ["연 1만km", "연 2만km", "연 3만km", "연 4만km", "무제한", "상담 후 결정"];

  function isRentalUsage() {
    return state.usage === "장기렌트" || state.usage === "리스";
  }

  function resetRentalConditions() {
    state.rentalInitialCost = "";
    state.rentalRate = "";
    state.mileage = "";
  }

  function paymentAmountText() {
    if (state.initialCost !== "선수금" || state.paymentAmount === "") return "";
    return `선수금 ${Number(state.paymentAmount).toLocaleString("ko-KR")}만원`;
  }

  function paymentSummary() {
    if (isRentalUsage()) {
      return [state.rentalInitialCost || "상담 후 결정", state.rentalRate, state.mileage].filter(Boolean).join(" · ");
    }
    if (!state.initialCost || state.initialCost === "상담 후 결정") return "상담 후 결정";
    return [state.initialCost === "선수금" ? "할부" : "일시불", paymentAmountText(), state.initialCost === "선수금" && state.installmentTerm].filter(Boolean).join(" · ");
  }

  function renderStepFour() {
    return `
      <div class="wizard-step">
        ${selectedVehicleHtml()}

        <div class="step-heading">
          <span>STEP 04</span>
          <h2>이용조건을 선택해 주세요.</h2>
        </div>

        <fieldset class="option-block" data-option-section="usage">
          <legend><b>1</b> 이용 방식 선택</legend>
          <div class="segment-control two-column usage-row" data-group="usage">
            ${usageOptions.map(value => `
              <button class="${state.usage === value ? "active" : ""}" type="button" data-value="${value}">${value}</button>
            `).join("")}
          </div>
        </fieldset>

        ${isRentalUsage() ? `
          <fieldset class="option-block" data-option-section="rentalInitialCost">
            <legend><b>2</b> 초기비용 선택</legend>
            <div class="segment-control two-column" data-group="rentalInitialCost">
              ${rentalCostOptions.map(value => `
                <button type="button" class="${state.rentalInitialCost === value ? "active" : ""}" data-value="${value}" aria-pressed="${state.rentalInitialCost === value}">${value}</button>
              `).join("")}
            </div>
          </fieldset>
          ${["선수금", "보증금"].includes(state.rentalInitialCost) ? `
            <fieldset class="option-block conditional-block" data-option-section="rentalRate">
              <legend>${state.rentalInitialCost} 비율</legend>
              <div class="rate-grid" data-group="rentalRate">
                ${rentalRateOptions.map(value => `
                  <button type="button" class="${state.rentalRate === value ? "active" : ""}" data-value="${value}" aria-pressed="${state.rentalRate === value}">${value}</button>
                `).join("")}
              </div>
            </fieldset>
          ` : ""}
          <fieldset class="option-block" data-option-section="mileage">
            <legend><b>3</b> 연간 주행거리 선택</legend>
            <div class="mileage-grid" data-group="mileage">
              ${mileageOptions.map(value => `
                <button type="button" class="${state.mileage === value ? "active" : ""}" data-value="${value}" aria-pressed="${state.mileage === value}">${value}</button>
              `).join("")}
            </div>
          </fieldset>
        ` : ""}

        ${state.usage === "할부 / 일시불" ? `
          <fieldset class="option-block" data-option-section="initialCost">
            <legend><b>2</b> 결제 조건 선택</legend>
            <div class="segment-control three-column payment-tabs" data-group="initialCost" role="group" aria-label="결제 방식">
              ${paymentOptions.map(value => `
                <button class="${state.initialCost === value ? "active" : ""}" type="button" data-value="${value}" aria-pressed="${state.initialCost === value}">${value === "선수금" ? "할부" : value}</button>
              `).join("")}
            </div>
            ${state.initialCost === "선수금" ? `
            <div class="payment-entry">
              <div class="payment-period" data-option-section="installmentTerm">
                <label for="otherInstallmentTerm">할부기간</label>
                <select id="otherInstallmentTerm" aria-label="할부 개월 수" data-payment-detail="installmentTerm">
                  ${installmentTermOptions.map(value => `<option value="${value}" ${state.installmentTerm === value ? "selected" : ""}>할부 ${value}</option>`).join("")}
                </select>
              </div>
              <div class="payment-amount-row" data-option-section="paymentAmount">
                <label for="paymentAmount">선수금</label>
                <div class="payment-amount-controls">
                  <div class="payment-amount-field">
                    <span class="payment-amount-placeholder" aria-hidden="true" ${state.paymentAmount !== "" ? "hidden" : ""}>금액 입력</span>
                    <input id="paymentAmount" type="text" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="0" value="${state.paymentAmount}" />
                    <span>만원</span>
                  </div>
                  <button type="button" class="payment-query" id="paymentQuery">조회</button>
                </div>
              </div>
            </div>
            ` : ""}
            ${state.initialCost === "선수금" ? window.CardFinance.render({
              vehicleKey: [state.brandName, state.carName, state.trim, state.subTrim].join("|"),
              amount: state.paymentAmount,
              term: /^\d/.test(state.installmentTerm) ? String(parseInt(state.installmentTerm, 10)) : ""
            }) : ""}
          </fieldset>

        ` : ""}

        <p class="validation-message" id="validationMessage"></p>
      </div>
    `;
  }

  function renderStepFive() {
    const selectedOptions = getSelectedOptionObjects();
    return `
      <div class="wizard-step">
        <div class="step-heading">
          <span>STEP 05</span>
          <h2>견적 받아볼 정보를 입력해주세요.</h2>
          <p>선택한 조건으로 견적서를 보내드립니다.</p>
        </div>

        <div class="estimate-summary">
          <h3>선택한 견적 조건</h3>
          <dl>
            <div><dt>차량</dt><dd>${state.brandName && state.carName ? `${state.brandName} ${state.carName}` : "상담 후 결정"} · ${paintDisplayName(currentPaint()) || "상담 후 결정"}</dd></div>
            <div><dt>세부모델</dt><dd>${state.trim || "상담 후 결정"}${state.subTrim ? ` · ${state.subTrim}` : ""}</dd></div>
            <div class="estimate-summary__option-row">
              <dt>선택 옵션</dt>
              <dd class="estimate-summary__options">${selectedOptions.length ? `
                <details class="estimate-summary__option-details">
                  <summary><span>${selectedOptions.length}개 선택</span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg></summary>
                  <ul aria-label="선택한 옵션 목록">${selectedOptions.map(option => `<li>${option.name}${option.isPaintSurcharge ? ` (${option.price})` : ""}</li>`).join("")}</ul>
                </details>
              ` : "선택 없음"}</dd>
            </div>
            <div><dt>이용조건</dt><dd>${state.usage || "상담 후 결정"} · ${paymentSummary()}</dd></div>
            <div class="discount-rate"><dt>${currentMonth}월 할인율</dt><dd>최대 10%</dd></div>
            <div class="delivery-event" role="group" aria-label="출고이벤트 혜택">
              <dt class="delivery-event__ticket">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                  <rect x="3.5" y="9" width="17" height="12" rx="1.6"></rect>
                  <path d="M2.5 9h19V6.5a1.5 1.5 0 0 0-1.5-1.5H4a1.5 1.5 0 0 0-1.5 1.5V9Z"></path>
                  <path d="M12 5v16M12 5C10 5 7.5 4.3 7.5 2.9a1.8 1.8 0 0 1 2-1.5C11.2 1.4 12 3.2 12 5ZM12 5c2 0 4.5-.7 4.5-2.1a1.8 1.8 0 0 0-2-1.5C12.8 1.4 12 3.2 12 5Z"></path>
                </svg>
                <span>출고이벤트</span>
              </dt>
              <dd class="delivery-event__benefits">블랙박스, 썬팅, 코일매트, 상품권 <strong>최대 100만원</strong> 증정</dd>
            </div>
            ${isElectricVehicle() ? `<div><dt>보조금 지역</dt><dd data-summary-subsidy-region>${state.subsidyRegion || "선택 전"}</dd></div>` : ""}
          </dl>
        </div>

        ${isElectricVehicle() ? `
          <fieldset class="option-block subsidy-region-block" data-option-section="subsidy-region">
            <legend>지역별 보조금</legend>
            <p class="option-helper">전기차 보조금 확인을 위해 차량 등록 예정 지역을 선택해 주세요.</p>
            <small class="subsidy-notice">*실제 보조금은 차종·세부모델·지자체 예산에 따라 달라질 수 있습니다.</small>
            <div class="wizard-select">
              <select id="subsidyRegionSelect" aria-label="전기차 보조금 지역 선택">
                <option value="" selected disabled hidden>등록 지역을 선택해 주세요</option>
                ${subsidyRegions.map(region => `
                  <option value="${region}" ${state.subsidyRegion === region ? "selected" : ""}>${region}</option>
                `).join("")}
              </select>
            </div>
          </fieldset>
        ` : ""}

        <div class="customer-fields">
          <label>
            성함
            <input id="customerName" name="name" placeholder="성함을 입력해 주세요" autocomplete="name"
              minlength="2" maxlength="30" aria-describedby="customerNameError" required>
            <span class="field-error" id="customerNameError" aria-live="polite"></span>
          </label>
          <label>
            연락처
            <input id="customerPhone" name="phone" inputmode="numeric" placeholder="연락처를 입력해 주세요"
              autocomplete="tel" maxlength="13" aria-describedby="customerPhoneError" required>
            <span class="field-error" id="customerPhoneError" aria-live="polite"></span>
          </label>

          <fieldset class="contact-method-field">
            <legend>견적 받아볼 방법</legend>
            <div class="contact-method-options" role="radiogroup" aria-describedby="contactMethodError">
              ${["전화", "문자", "카톡"].map(method => `
                <label class="contact-method-option">
                  <input type="radio" name="contactMethod" value="${method}" ${state.contactMethod === method ? "checked" : ""}>
                  <span>${method}</span>
                </label>
              `).join("")}
            </div>
            <span class="field-error" id="contactMethodError" aria-live="polite"></span>
          </fieldset>
        </div>

        <div class="wizard-privacy-row">
          <label class="wizard-privacy">
            <input id="privacyAgree" type="checkbox" required checked>
            <span>개인정보 수집 및 이용에 동의합니다.</span>
          </label>
          <button type="button" class="privacy-open-button" id="privacyOpenButton" aria-haspopup="dialog" aria-controls="privacyModal">내용보기</button>
        </div>
        <p class="validation-message" id="validationMessage"></p>
      </div>
    `;
  }

  function renderBlockedComplete() {
    return `
      <div class="wizard-complete wizard-complete--blocked" role="status">
        <div class="blocked-complete__icon" aria-hidden="true">!</div>
        <h2>견적 신청이 제한되었습니다.</h2>
        <p>현재 해당 접속 환경에서는 견적 신청을 진행하실 수 없습니다.</p>
        <section class="blocked-complete__notice" aria-label="법적 조치 안내">
          <strong>⚠ 법적 조치 안내</strong>
          <p>반복적인 허위 견적 신청 및 서비스 이용 방해 행위가 지속될 경우<br class="blocked-complete__desktop-break"> 관련 법령에 따라 법적 조치가 취해질 수 있습니다.</p>
        </section>
        <p class="blocked-complete__support">정상적인 상담을 원하시는 경우 고객센터로 문의해 주세요.</p>
        <button type="button" id="restartButton">홈으로 돌아가기</button>
      </div>
    `;
  }

  function renderComplete() {
    const paint = currentPaint();
    const pendingText = "상담 후 결정";
    const brandText = state.brandName || pendingText;
    const carText = state.carName || pendingText;
    const colorText = paintDisplayName(paint) || pendingText;
    const modelText = state.trim
      ? `${state.trim}${state.subTrim ? ` · ${state.subTrim}` : ""}`
      : pendingText;
    const usageText = state.usage || pendingText;
    const initialCostText = paymentSummary();
    const subsidyRegionText = isElectricVehicle()
      ? (state.subsidyRegion || pendingText)
      : "해당 없음";
    const vehicleTitle = state.brandName && state.carName
      ? `${state.brandName} ${state.carName}`
      : pendingText;

    return `
      <div class="wizard-complete">
        <span>✓</span>
        <h2>견적 신청이 완료되었습니다.</h2>
        <p>아래 신청 내용을 확인해 주세요.<br>전담 매니저가 확인 후 연락드릴 예정입니다.</p>

        <section class="completion-summary" aria-label="견적 신청 내역">
          <div class="completion-vehicle">
            <img src="${currentCarImage()}" alt="${vehicleTitle}">
            <div>
              <small>선택 차량</small>
              <strong>${vehicleTitle}</strong>
              <span>${colorText}</span>
            </div>
          </div>

          <div class="completion-section">
            <h3>차량 및 이용조건</h3>
            <dl class="completion-details">
              <div><dt>브랜드</dt><dd>${brandText}</dd></div>
              <div><dt>차량</dt><dd>${carText}</dd></div>
              <div><dt>외장 색상</dt><dd>${colorText}</dd></div>
              <div><dt>세부 모델</dt><dd>${modelText}</dd></div>
              <div><dt>추가 옵션</dt><dd>${getSelectedOptionSummary()}</dd></div>
              <div><dt>이용 방식</dt><dd>${usageText}</dd></div>
              <div><dt>결제 조건</dt><dd>${initialCostText}</dd></div>
              <div class="discount-rate"><dt>${currentMonth}월 할인율</dt><dd>최대 10%</dd></div>
              <div><dt>보조금 지역</dt><dd>${subsidyRegionText}</dd></div>
            </dl>
          </div>

          <div class="completion-section">
            <h3>신청자 정보</h3>
            <dl class="completion-details">
              <div><dt>성함</dt><dd>${state.customerName}</dd></div>
              <div><dt>연락처</dt><dd>${state.customerPhone}</dd></div>
              <div><dt>상담 방법</dt><dd>${state.contactMethod}</dd></div>
            </dl>
          </div>
        </section>

        <div class="wizard-spacer wizard-spacer--complete" aria-hidden="true"></div>
        <button type="button" id="restartButton">확인</button>
      </div>
    `;
  }

  function arrowIcon() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"></path></svg>`;
  }

  function checkIcon() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"></path></svg>`;
  }

  function render(options = {}) {
    syncTrimWithPaint();
    // 이전 단계/브라우저 뒤로가기로 남은 지원하지 않는 이용 방식도 무효화합니다.
    if (state.usage && !usageOptions.includes(state.usage)) {
      state.usage = "";
      resetRentalConditions();
      state.initialCost = "";
      state.paymentAmount = "";
      state.installmentTerm = "";
    }
    if (state.initialCost && !paymentOptions.includes(state.initialCost)) {
      state.initialCost = "";
      state.paymentAmount = "";
      state.installmentTerm = "";
    }
    const preserveScroll = options.preserveScroll === true;
    const preservedScrollY = preserveScroll ? window.scrollY : 0;
    const preservedContentHeight = preserveScroll ? content.offsetHeight : 0;
    const scrollRoot = document.documentElement;
    const scrollBody = document.body;
    const scroller = document.scrollingElement || scrollRoot;
    const previousRootBehavior = scrollRoot.style.scrollBehavior;
    const previousBodyBehavior = scrollBody.style.scrollBehavior;
    const previousRootAnchor = scrollRoot.style.overflowAnchor;
    const previousBodyAnchor = scrollBody.style.overflowAnchor;
    const previousContentAnchor = content.style.overflowAnchor;

    if (preserveScroll) {
      // innerHTML 교체 중에는 전역 scroll-behavior:smooth와 스크롤 앵커를
      // 잠시 끕니다. 그렇지 않으면 기존 위치 복원이 또 하나의 스크롤
      // 애니메이션이 되어 브랜드 선택 모션을 점프처럼 보이게 만듭니다.
      scrollRoot.style.scrollBehavior = "auto";
      scrollBody.style.scrollBehavior = "auto";
      scrollRoot.style.overflowAnchor = "none";
      scrollBody.style.overflowAnchor = "none";
      content.style.overflowAnchor = "none";
      content.style.minHeight = `${preservedContentHeight}px`;
    }

    ensureSelection();

    if (state.submitted) {
      indicator.hidden = true;
      actions.hidden = true;
      spacer.hidden = true;
      content.innerHTML = state.blockedSubmission ? renderBlockedComplete() : renderComplete();
      updateReviewPlacement();
      bindCompleteEvents();
      return;
    }

    indicator.hidden = false;
    actions.hidden = false;
    spacer.hidden = false;

    const renderers = [renderStepOne, renderStepTwo, renderStepThree, renderStepFour, renderStepFive];
    content.innerHTML = renderers[state.step - 1]();
    updateReviewPlacement();

    [...indicator.children].forEach((item, index) => {
      const tabStep = index + 1;
      const button = item.querySelector("[data-step-tab]");

      item.classList.toggle("active", tabStep === state.step);
      item.classList.toggle("done", tabStep < state.step);

      if (button) {
        const canNavigate = tabStep <= state.maxReachedStep;
        button.disabled = !canNavigate;
        button.setAttribute("aria-current", tabStep === state.step ? "step" : "false");
      }
    });
    indicator.className = `step-indicator progress-${state.step}`;

    const shouldShowConsultButton = state.step >= 1 && state.step <= 3;

    backButton.hidden = state.step === 1;
    consultButton.hidden = !shouldShowConsultButton;
    consultButton.textContent = "바로 견적신청";
    actions.classList.toggle("has-consult-button", shouldShowConsultButton);
    nextButton.innerHTML = `${state.step === 5 ? "견적신청" : "다음 단계"} ${arrowIcon()}`;

    bindStepEvents();

    if (preserveScroll) {
      // CSS smooth를 끈 상태에서 실제 스크롤 컨테이너 값을 직접 고정합니다.
      // 두 프레임 동안 유지해 DOM 높이 계산과 브라우저 앵커 보정이 끝난 뒤
      // 원래 설정을 복원합니다.
      scroller.scrollTop = preservedScrollY;

      window.requestAnimationFrame(() => {
        scroller.scrollTop = preservedScrollY;

        window.requestAnimationFrame(() => {
          scroller.scrollTop = preservedScrollY;
          content.style.minHeight = "";
          scrollRoot.style.scrollBehavior = previousRootBehavior;
          scrollBody.style.scrollBehavior = previousBodyBehavior;
          scrollRoot.style.overflowAnchor = previousRootAnchor;
          scrollBody.style.overflowAnchor = previousBodyAnchor;
          content.style.overflowAnchor = previousContentAnchor;
        });
      });
    }
  }

  function scrollToNextSelection(selector, block = "start", viewportTop = null, behavior = "smooth") {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // 렌더 직후에는 레이아웃 높이가 한두 프레임 동안 변할 수 있으므로
    // 목표 요소를 매번 다시 찾고 실제 좌표로 이동합니다.
    const moveToTarget = () => {
      const target = content.querySelector(selector) || document.querySelector(selector);
      if (!target) return;

      content.style.minHeight = "";

      const header = document.querySelector(".wizard-header") || document.querySelector(".site-header");
      const headerHeight = header ? header.getBoundingClientRect().height : 0;
      const rect = target.getBoundingClientRect();
      const targetTop = window.scrollY + rect.top;

      const destination = viewportTop !== null
        ? targetTop - Number(viewportTop)
        : targetTop - headerHeight - 8;

      window.scrollTo({
        top: Math.max(0, destination),
        left: 0,
        behavior: prefersReducedMotion ? "auto" : behavior
      });
    };

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(moveToTarget);
    });

    // 모바일 브라우저의 늦은 레이아웃 보정까지 반영합니다.
    window.setTimeout(moveToTarget, 120);
  }

  let vehicleScrollAnimationId = 0;
  let vehicleScrollComplete = null;

  function scrollToVehicleSectionTopSmooth(onComplete = null) {
    const section = content.querySelector('[data-option-section="car"]');
    if (!section) return false;

    const title = section.querySelector('legend') || section;
    const header = document.querySelector('.wizard-header') || document.querySelector('.site-header');
    const headerRect = header ? header.getBoundingClientRect() : null;
    const headerBottom = headerRect ? Math.max(0, headerRect.bottom) : 0;
    const startScrollY = window.scrollY;
    const titleTop = startScrollY + title.getBoundingClientRect().top;
    const destination = Math.max(0, Math.round(titleTop - headerBottom - 12));

    window.cancelAnimationFrame(vehicleScrollAnimationId);
    vehicleScrollComplete = onComplete;

    const root = document.documentElement;
    const body = document.body;
    const scroller = document.scrollingElement || root;
    const previousRootBehavior = root.style.scrollBehavior;
    const previousBodyBehavior = body.style.scrollBehavior;

    // 브랜드 선택에서는 반드시 모션이 보여야 하므로 CSS smooth나
    // 운영체제의 reduced-motion 설정에 맡기지 않고 직접 애니메이션합니다.
    root.style.scrollBehavior = 'auto';
    body.style.scrollBehavior = 'auto';

    const distance = destination - startScrollY;
    const duration = Math.min(900, Math.max(620, Math.abs(distance) * 0.8));
    const startedAt = performance.now();
    const easeInOutCubic = progress => progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;

    const finish = () => {
      scroller.scrollTop = destination;
      root.style.scrollBehavior = previousRootBehavior;
      body.style.scrollBehavior = previousBodyBehavior;

      const callback = vehicleScrollComplete;
      vehicleScrollComplete = null;
      if (typeof callback === 'function') callback(destination);
    };

    if (Math.abs(distance) < 2) {
      finish();
      return true;
    }

    const animate = now => {
      const progress = Math.min(1, (now - startedAt) / duration);
      scroller.scrollTop = Math.round(startScrollY + distance * easeInOutCubic(progress));

      if (progress < 1) {
        vehicleScrollAnimationId = window.requestAnimationFrame(animate);
        return;
      }

      finish();
    };

    vehicleScrollAnimationId = window.requestAnimationFrame(animate);
    return true;
  }

  function enablePaintDragScroll(scroller) {
    if (!scroller || scroller.dataset.dragReady === "true") return;

    let isDragging = false;
    let startX = 0;
    let startScrollLeft = 0;
    let moved = false;

    const getPageX = event => {
      if (typeof event.pageX === "number") return event.pageX;
      if (event.touches && event.touches[0]) return event.touches[0].pageX;
      if (event.changedTouches && event.changedTouches[0]) return event.changedTouches[0].pageX;
      return 0;
    };

    const startDrag = event => {
      isDragging = true;
      moved = false;
      startX = getPageX(event);
      startScrollLeft = scroller.scrollLeft;
      scroller.classList.add("is-dragging");
      scroller.dataset.dragMoved = "false";
    };

    const moveDrag = event => {
      if (!isDragging) return;
      const currentX = getPageX(event);
      const diff = currentX - startX;
      if (Math.abs(diff) > 5) {
        moved = true;
        scroller.dataset.dragMoved = "true";
      }
      scroller.scrollLeft = startScrollLeft - diff;
      if (event.cancelable) event.preventDefault();
    };

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      scroller.classList.remove("is-dragging");
      window.setTimeout(() => {
        scroller.dataset.dragMoved = "false";
      }, 40);
    };

    scroller.addEventListener("mousedown", startDrag);
    scroller.addEventListener("mousemove", moveDrag);
    window.addEventListener("mouseup", endDrag);
    scroller.addEventListener("mouseleave", endDrag);

    // 터치 기기에서는 브라우저의 기본 가로 스와이프를 사용합니다.
    // touchmove에서 preventDefault를 호출하면 일부 모바일 브라우저에서
    // overflow-x 스크롤이 막힐 수 있으므로 별도 터치 드래그를 등록하지 않습니다.

    scroller.addEventListener("click", event => {
      if (scroller.dataset.dragMoved === "true") {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);

    scroller.dataset.dragReady = "true";
  }

  function updatePaintOverflow(scroller) {
    if (!scroller) return;

    // 실제 기기에서 색상 버튼이 완전히 다 보이는지 확인합니다.
    // 마지막 색상이 아주 조금이라도 잘리거나 경계에 애매하게 걸리면
    // overflow로 판단해서 안내 문구와 스와이프를 활성화합니다.
    scroller.classList.remove("has-paint-overflow");

    window.requestAnimationFrame(() => {
      const buttons = scroller.querySelectorAll("button");
      const lastButton = buttons[buttons.length - 1];

      const hasScrollOverflow = scroller.scrollWidth > scroller.clientWidth + 1;

      let hasPartialClip = false;

      if (lastButton) {
        const scrollerRect = scroller.getBoundingClientRect();
        const lastButtonRect = lastButton.getBoundingClientRect();

        // 우측 여유 8px까지 확보되지 않으면 "애매하게 걸린 상태"로 판단합니다.
        const safeRightEdge = scrollerRect.right - 8;

        hasPartialClip = lastButtonRect.right > safeRightEdge;
      }

      const isOverflowing = hasScrollOverflow || hasPartialClip;

      scroller.classList.toggle("has-paint-overflow", isOverflowing);

      if (isOverflowing) {
        enablePaintDragScroll(scroller);
      }
    });
  }

  function initScrollablePaints() {
    content.querySelectorAll(".wizard-paints").forEach(updatePaintOverflow);
  }

  let paintResizeTimer = 0;

  window.addEventListener("resize", () => {
    window.clearTimeout(paintResizeTimer);
    paintResizeTimer = window.setTimeout(() => {
      initScrollablePaints();
    }, 100);
  });

  let optionCategoryResizeObserver = null;

  function updateOptionCategoryArrows() {
    const scroller = content.querySelector("[data-option-categories]");
    if (!scroller) return;
    const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    content.querySelectorAll("[data-option-category-scroll]").forEach(button => {
      button.hidden = maxScroll <= 1 || (button.dataset.optionCategoryScroll === "-1"
        ? scroller.scrollLeft <= 1
        : scroller.scrollLeft >= maxScroll - 1);
    });
  }

  function bindOptionCategoryScroll() {
    if (optionCategoryResizeObserver) optionCategoryResizeObserver.disconnect();
    const scroller = content.querySelector("[data-option-categories]");
    if (!scroller) return;
    enablePaintDragScroll(scroller);
    scroller.addEventListener("scroll", updateOptionCategoryArrows, { passive: true });
    content.querySelectorAll("[data-option-category-scroll]").forEach(button => {
      button.addEventListener("click", () => {
        scroller.scrollBy({
          left: Number(button.dataset.optionCategoryScroll) * Math.max(140, scroller.clientWidth * 0.7),
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
        });
      });
    });
    if (typeof ResizeObserver !== "undefined") {
      optionCategoryResizeObserver = new ResizeObserver(updateOptionCategoryArrows);
      optionCategoryResizeObserver.observe(scroller);
    }
  }

  function bindOptionFilters() {
    bindOptionCategoryScroll();
    let currentGroup = "선택 옵션";
    let currentCategory = "전체";
    let expanded = false;

    function applyFilters(resetSpecifications = false) {
      const isIncluded = currentGroup === "기본 포함";
      const layout = getCurrentOptionLayout();
      const groupCategories = getCurrentOptionCategories(currentGroup);
      const showChoiceCategories = Array.isArray(layout.categories?.["선택 옵션"]);
      const filterCategories = isIncluded || showChoiceCategories;
      const summary = content.querySelector(".trim-option-selected-count");
      if (summary) summary.hidden = isIncluded;
      const categories = content.querySelector("[data-option-category-nav]");
      content.querySelectorAll("[data-option-tab]").forEach(tab => {
        const active = tab.dataset.optionTab === currentGroup;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-pressed", String(active));
      });
      content.querySelectorAll("[data-option-category]").forEach(button => {
        button.hidden = !groupCategories.includes(button.dataset.optionCategory) || (button.dataset.optionCategory !== "전체" && !getCurrentTrimOptions().some(item => (item.status === "기본 포함" ? "기본 포함" : "선택 옵션") === currentGroup && item.category === button.dataset.optionCategory));
        const active = button.dataset.optionCategory === currentCategory;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      const visibleCategoryCount = content.querySelectorAll("[data-option-category]:not([hidden])").length;
      const minimumCategoryCount = !isIncluded && state.brandName === "기아" ? 2 : 1;
      if (categories) categories.hidden = !filterCategories || OPTION_CONFIG.showCategories === false || visibleCategoryCount <= minimumCategoryCount;
      updateOptionCategoryArrows();
      let matchingCount = 0;
      content.querySelectorAll("[data-option-group]").forEach(card => {
        const matchesCategory = !filterCategories || currentCategory === "전체" || card.dataset.optionItemCategory === currentCategory;
        const matches = card.dataset.optionGroup === currentGroup && matchesCategory;
        if (resetSpecifications && card.classList.contains("trim-specification")) {
          card.open = matches && currentCategory !== "전체";
        }
        if (matches) matchingCount += 1;
        card.hidden = !matches || (!expanded && matchingCount > OPTION_PREVIEW_COUNT);
      });
      const more = content.querySelector("[data-option-more]");
      if (more) {
        more.hidden = matchingCount <= OPTION_PREVIEW_COUNT;
        more.setAttribute("aria-expanded", String(expanded));
        more.querySelector("[data-option-more-label]").textContent = expanded
          ? "접기"
          : `옵션 더보기 (${matchingCount - OPTION_PREVIEW_COUNT}개)`;
      }
      const grid = content.querySelector("#trimOptionGrid");
      if (grid) grid.setAttribute("aria-label", `${layout.labels?.[currentGroup] || (isIncluded ? "기본 포함 옵션" : "선택 옵션")} · ${currentCategory}`);
      const empty = content.querySelector("[data-option-tab-empty]");
      if (empty) {
        empty.hidden = matchingCount > 0;
        empty.querySelector("[data-option-tab-empty-message]").textContent = isIncluded
          ? currentCategory === "전체" ? "현재 트림에 등록된 기본 포함 옵션이 없습니다." : `${currentCategory}에 등록된 기본 포함 옵션이 없습니다.`
          : "현재 트림에서 추가로 선택할 수 있는 옵션이 없습니다.";
      }
    }
    content.querySelectorAll("[data-option-tab]").forEach(button => {
      button.addEventListener("click", () => {
        currentGroup = button.dataset.optionTab;
        currentCategory = "전체";
        expanded = false;
        applyFilters(true);
        const scroller = content.querySelector("[data-option-categories]");
        if (scroller) {
          scroller.scrollLeft = 0;
          updateOptionCategoryArrows();
        }
      });
    });
    content.querySelectorAll("[data-option-category]").forEach(button => {
      button.addEventListener("click", () => {
        currentCategory = button.dataset.optionCategory;
        expanded = false;
        applyFilters(true);
      });
    });
    content.querySelector("[data-option-more]")?.addEventListener("click", () => {
      expanded = !expanded;
      applyFilters();
      if (!expanded) content.querySelector("#trimOptionGrid")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    applyFilters();
  }

  function bindStepEvents() {
    bindOptionFilters();
    initScrollablePaints();

    // 관리 파일에서 이미지 경로를 잘못 지정해도 카드 레이아웃이 무너지지 않게 합니다.
    content.querySelectorAll(".trim-option-card__thumb img").forEach(image => {
      image.addEventListener("error", () => {
        const fallback = assetUrl("images/option-thumbnails/option-placeholder.svg");
        if (!image.src.startsWith(fallback)) image.src = fallback;
      });
    });

    content.querySelectorAll("[data-group]").forEach(group => {
      group.addEventListener("click", event => {
        const button = event.target.closest("button[data-value]");
        if (!button) return;

        const key = group.dataset.group;
        const value = button.dataset.value;
        const previousPaymentType = state.initialCost;
        if (key === "usage" && !usageOptions.includes(value)) return;
        if (key === "usage" && state.usage === value) {
          if (value !== "할부 / 일시불" || state.initialCost !== "상담 후 결정") return;
          state.initialCost = state.lastPaymentType;
          if (state.initialCost === "선수금" && !state.installmentTerm) state.installmentTerm = "24개월";
        }
        if (key === "initialCost" && state.initialCost === value) return;

        // 재렌더링으로 선택 버튼이 사라지기 전에 포커스를 해제해
        // 브라우저가 이전 버튼 위치로 스크롤을 되돌리지 않게 합니다.
        button.blur();

        if (key === "market") {
          const marketChanged = state.market !== value;
          state.market = value;

          if (marketChanged) {
            state.brandName = "";
            state.carName = "";
            state.paintId = "";
            resetSelectionsAfterVehicleChange();
          }
        } else {
          if (key === "usage") resetRentalConditions();
          state[key] = value;
          if (key === "rentalInitialCost") state.rentalRate = "";

          // 이용 방식이 바뀌면 할부·일시불의 이전 조건을 비웁니다.
          if (key === "usage" && value !== "할부 / 일시불") {
            state.initialCost = "";
            state.paymentAmount = "";
            state.installmentTerm = "";
          }

          if (key === "usage" && value === "할부 / 일시불" && !state.initialCost) {
            state.initialCost = "선수금";
            state.lastPaymentType = "선수금";
            state.installmentTerm = "24개월";
          }

          if (key === "initialCost" && value !== "상담 후 결정") {
            if (value !== state.lastPaymentType || previousPaymentType !== "상담 후 결정") {
              state.paymentAmount = "";
              state.installmentTerm = value === "선수금" ? "24개월" : "";
            }
            state.lastPaymentType = value;
          }
        }
        render({ preserveScroll: key === "market" || state.step === 4 });

        if (key === "market") {
          scrollToNextSelection('[data-option-section="brand"]', "start");
        } else if (key === "usage") {
          if (isRentalUsage()) {
            scrollToNextSelection('[data-option-section="rentalInitialCost"]', "start");
          } else if (value !== "할부 / 일시불") {
            window.CardFinance.scrollToTop("actions");
          } else {
            window.CardFinance.scrollToTop("initialCost");
          }
        } else if (key === "initialCost") {
          window.CardFinance.scrollToTop("initialCost");
        } else if (key === "installmentTerm") {
          window.CardFinance.scrollToTop();
        } else if (key === "rentalInitialCost") {
          scrollToNextSelection(["선수금", "보증금"].includes(value) ? '[data-option-section="rentalRate"]' : '[data-option-section="mileage"]', "start");
        } else if (key === "rentalRate") {
          scrollToNextSelection('[data-option-section="mileage"]', "start");
        }
      });
    });

    content.querySelectorAll("[data-payment-detail]").forEach(input => {
      input.addEventListener("change", () => {
        const key = input.dataset.paymentDetail;
        const value = input.value;
        if (key === "installmentTerm" && value && !installmentTermOptions.includes(value)) return;
        state[key] = value;
        render({ preserveScroll: true });
        document.getElementById(input.id)?.focus({ preventScroll: true });
      });
    });

    content.querySelector("#paymentAmount")?.addEventListener("input", event => {
      const input = event.target;
      input.value = input.value.replace(/[^0-9]/g, "").slice(0, 7);
      state.paymentAmount = input.value;
      input.closest(".payment-amount-field").querySelector(".payment-amount-placeholder").hidden = input.value !== "";
      input.removeAttribute("aria-invalid");
      const message = document.getElementById("validationMessage");
      if (message) message.textContent = "";
    });
    content.querySelector("#paymentQuery")?.addEventListener("click", () => {
      if (!validateCurrentStep()) return;
      render({ preserveScroll: true });
      window.CardFinance.scrollToTop();
    });
    content.querySelector("#paymentAmount")?.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      content.querySelector("#paymentQuery")?.click();
    });

    content.querySelectorAll(".wizard-brand-grid button[data-brand]").forEach(button => {
      button.addEventListener("click", () => {
        button.blur();

        const nextBrandName = button.dataset.brand;
        const brandChanged = state.brandName !== nextBrandName;

        state.brandName = nextBrandName;

        if (brandChanged) {
          state.carName = "";
          state.paintId = "";
          resetSelectionsAfterVehicleChange();
        }

        // importcar와 동일하게 차량 아이템을 먼저 렌더링한 뒤,
        // 새 레이아웃이 확정된 차량 제목 위치로 부드럽게 이동합니다.
        render({ preserveScroll: true });
        scrollToNextSelection('[data-option-section="car"]', "start");
      });
    });

    content.querySelectorAll("[data-paint]").forEach(button => {
      button.addEventListener("click", () => {
        const nextPaintId = button.dataset.paint;
        const nextPaint = currentPaints().find(item => item.id === nextPaintId);
        if (!nextPaint || state.paintId === nextPaintId) return;

        state.paintId = nextPaintId;
        syncTrimWithPaint();

        const paintButtons = content.querySelectorAll("[data-paint]");
        paintButtons.forEach(item => {
          const isActive = item.dataset.paint === nextPaintId;
          item.classList.toggle("active", isActive);
          item.setAttribute("aria-pressed", String(isActive));
        });

        const chosenPaintName = content.querySelector(".chosen-paint strong");
        if (chosenPaintName) chosenPaintName.innerHTML = paintChoiceHtml(nextPaint);
        const guide = content.querySelector("[data-paint-trim-guide]");
        if (guide) {
          guide.hidden = !shouldShowPaintTrimGuide();
          guide.innerHTML = paintTrimGuideHtml(nextPaint);
        }

        const vehicleImage = content.querySelector(".wizard-car-image img");
        if (!vehicleImage) return;

        const nextImage = new Image();
        nextImage.decoding = "async";
        nextImage.onload = () => {
          if (state.paintId !== nextPaintId || !vehicleImage.isConnected) return;
          vehicleImage.src = assetUrl(paintImagePath(nextPaint));
          vehicleImage.alt = `${state.brandName} ${state.carName} ${nextPaint.name}`;
        };
        nextImage.src = assetUrl(paintImagePath(nextPaint));
      });
    });

    content.querySelectorAll("[data-car-card]").forEach(button => {
      button.addEventListener("click", () => {
        const nextCarName = button.dataset.carCard;
        const carChanged = state.carName !== nextCarName;
        state.carName = nextCarName;

        if (carChanged) {
          state.paintId = "";
          resetSelectionsAfterVehicleChange();
        }

        render();

        if (state.carName) {
          scrollToNextSelection('.wizard-car-card', "start", 76);
        }
      });
    });


    content.querySelectorAll("[data-engine-model]").forEach(button => {
      button.addEventListener("click", () => {
        const group = currentVehicle()?.detailModels?.find(item => item.name === button.dataset.engineModel);
        if (!isModelAvailableForPaint(group)) return;
        state.trim = button.dataset.engineModel;
        state.subTrim = "";
        state.selectedOptions = [];
        state.openOptionInfoId = "";
        render();

        // 2페이지에서는 세부모델 선택 후 다음 항목으로 내려가지 않고
        // "1. 세부모델" 섹션 상단 위치를 유지합니다.
        scrollToNextSelection('[data-option-section="engine-model"]', "start");
      });
    });

    content.querySelectorAll("[data-sub-trim]").forEach(button => {
      button.addEventListener("click", () => {
        openTrimDetailModal(button.dataset.subTrim);
      });
    });


    // 추가 선택 가능한 옵션은 + 버튼뿐 아니라 사진과 정보 영역 등 카드 전체를 눌러도 선택됩니다.
    // 버튼에 별도의 클릭 핸들러를 달지 않아 이벤트 버블링으로 두 번 토글되지 않습니다.
    content.querySelectorAll("[data-option-card]").forEach(card => {
      card.addEventListener("click", event => {
        // 추후 카드 안에 다른 독립 동작 버튼이 생겨도 옵션 선택으로 처리하지 않습니다.
        if (event.target.closest("button:not([data-option-toggle])")) return;

        const optionId = card.dataset.optionCard;
        const option = getCurrentTrimOptions().find(item => item.id === optionId && item.status === "선택 옵션");
        if (!option) return;

        const selected = new Set(Array.isArray(state.selectedOptions) ? state.selectedOptions : []);
        const wasSelected = selected.has(optionId);
        const effectiveBefore = getEffectiveOptionIds(selected);
        const validation = content.querySelector("#validationMessage");
        const blockReason = option.requiredForTrim || getOptionPackageOwner(option, effectiveBefore) || getOptionRequiredOwner(option, effectiveBefore) || !wasSelected ? getOptionSelectionBlockReason(option, effectiveBefore) : "";
        if (blockReason) {
          if (validation) validation.textContent = `${option.name}: ${blockReason}`;
          return;
        }
        if (validation) validation.textContent = "";
        if (wasSelected) selected.delete(optionId);
        else {
          if (Array.isArray(option.excludes)) {
            getCurrentTrimOptions().forEach(item => {
              if (option.excludes.includes(item.id) || option.excludes.includes(item.name)) selected.delete(item.id);
            });
          }
          selected.add(optionId);
        }
        // 필수 패키지를 해제하면 그 패키지가 필요한 옵션도 함께 해제합니다.
        const availableOptions = getCurrentTrimOptions();
        let removed;
        do {
          removed = false;
          const effective = getEffectiveOptionIds(selected, availableOptions);
          availableOptions.forEach(item => {
            if (selected.has(item.id) && Array.isArray(item.requires) && item.requires.some(id => !effective.has(id))) {
              selected.delete(item.id);
              removed = true;
            }
          });
        } while (removed);
        state.selectedOptions = Array.from(selected);
        const effectiveSelected = getEffectiveOptionIds(selected, availableOptions);

        content.querySelectorAll("[data-option-card]").forEach(optionCard => {
          const item = availableOptions.find(item => item.id === optionCard.dataset.optionCard);
          if (!item) return;
          const isSelected = effectiveSelected.has(item.id);
          optionCard.classList.toggle("is-selected", isSelected);
          const button = optionCard.querySelector("[data-option-toggle]");
          if (button) {
            button.classList.toggle("is-active", isSelected);
            button.setAttribute("aria-pressed", String(isSelected));
            button.setAttribute("aria-label", `${item.name} ${isSelected ? "선택 취소" : "추가"}`);
            button.innerHTML = renderTrimOptionActionIcon(isSelected);
          }
        });
        syncOptionAvailability();
        const count = content.querySelector("[data-selected-option-count]");
        if (count) count.textContent = String(getSelectedOptionObjects().length);
        const total = content.querySelector("[data-selected-option-total]");
        if (total) total.textContent = getSelectedOptionTotalLabel();
        rememberWizardStep();
      });
    });

    syncOptionAvailability();

    content.querySelectorAll("[data-option-info-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        const option = getCurrentTrimOptions().find(item => item.id === button.dataset.optionInfoToggle);
        if (!option) return;
        const dialog = document.getElementById("optionDetailDialog");
        if (!dialog) return;
        document.getElementById("optionDetailTitle").textContent = formatOptionDetailText(option.name);
        const composition = (option.compositionTitles || option.detailTitles || []).map(formatOptionDetailText).filter(title => title !== formatOptionDetailText(option.name));
        document.getElementById("optionDetailDescription").textContent = `구성 품목\n${(composition.length ? composition : [formatOptionDetailText(option.name)]).map(title => `• ${title}`).join("\n")}`;
        document.getElementById("optionDetailSource").textContent = option.source || "차량별 제조사 자료 확인 필요";
        document.getElementById("optionDetailPrice").textContent = option.status === "기본 포함" ? "기본 포함" : getOptionPackageOwner(option) ? "패키지 포함" : option.price;
        dialog.querySelector("[data-option-detail-images]")?.remove();
        const detailSections = option.detailSections?.length
          ? option.detailSections
          : (option.detailImages?.length ? option.detailImages : option.image ? [option.image] : []).map((image, index) => ({ image, title: option.detailTitles?.[index] || option.name, description: index === 0 ? option.description || "" : "" }));
        if (!detailSections.length && option.description) detailSections.push({ title: option.name, description: option.description });
        if (detailSections.length) {
          const gallery = document.createElement("div");
          gallery.className = "option-detail-dialog__images";
          gallery.dataset.optionDetailImages = "";
          detailSections.forEach(section => {
            const figure = document.createElement("figure");
            if (section.image) {
              const img = document.createElement("img");
              img.src = getOptionThumbnail({ ...option, image: section.image });
              img.alt = formatOptionDetailText(section.title || option.name);
              img.loading = "lazy";
              figure.append(img);
            }
            const caption = document.createElement("figcaption");
            const title = document.createElement("strong");
            title.textContent = formatOptionDetailText(section.title || option.name);
            caption.append(title);
            if (section.description) {
              const description = document.createElement("p");
              description.className = "option-detail-dialog__item-description";
              description.textContent = formatOptionDetailText(section.description);
              caption.append(description);
            }
            figure.append(caption);
            gallery.append(figure);
          });
          document.getElementById("optionDetailDescription").after(gallery);
        }
        lockOptionDetailPage();
        try {
          dialog.showModal();
          dialog.querySelector(".option-detail-dialog__panel").scrollTop = 0;
        } catch (error) {
          unlockOptionDetailPage();
          throw error;
        }
      });
    });

    const subsidyRegionSelect = document.getElementById("subsidyRegionSelect");
    subsidyRegionSelect?.addEventListener("change", () => {
      state.subsidyRegion = subsidyRegionSelect.value;
      const summaryValue = document.querySelector('[data-summary-subsidy-region]');
      if (summaryValue) summaryValue.textContent = state.subsidyRegion;
      showValidation("");
    });

    const nameInput = document.getElementById("customerName");
    const phoneInput = document.getElementById("customerPhone");

    if (nameInput) {
      let isNameComposing = false;

      const clearNameError = () => {
        setFieldError(nameInput, document.getElementById("customerNameError"), "");
        showValidation("");
      };

      const sanitizeCompletedName = input => {
        input.value = input.value
          .replace(/[^가-힣A-Za-z\s]/g, "")
          .replace(/\s{2,}/g, " ")
          .trim();
      };

      // 모바일 한글 키보드는 조합 도중 input/compositionend가 여러 번 발생할 수 있습니다.
      // 입력 중에는 value를 절대 다시 쓰지 않고 오류 표시만 지웁니다.
      nameInput.addEventListener("compositionstart", () => {
        isNameComposing = true;
      });

      nameInput.addEventListener("compositionend", () => {
        isNameComposing = false;
        clearNameError();
      });

      nameInput.addEventListener("input", () => {
        clearNameError();
      });

      // 글자 조합이 모두 끝나고 입력란을 벗어날 때만 값을 정리합니다.
      nameInput.addEventListener("blur", event => {
        if (isNameComposing) return;
        sanitizeCompletedName(event.target);
      });
    }

    if (phoneInput) {
      phoneInput.addEventListener("input", event => {
        formatPhone(event);
        setFieldError(phoneInput, document.getElementById("customerPhoneError"), "");
        showValidation("");
      });
    }

    content.querySelectorAll('input[name="contactMethod"]').forEach(input => {
      input.addEventListener("change", event => {
        state.contactMethod = event.target.value;
        setFieldError(event.target, document.getElementById("contactMethodError"), "");
        showValidation("");
      });
    });

  
  const vehicleSearchModal = document.getElementById("vehicleSearchModal");
  const openVehicleSearchButton = document.getElementById("openVehicleSearch");
  const closeVehicleSearchButton = document.getElementById("closeVehicleSearch");
  const globalVehicleSearch = document.getElementById("globalVehicleSearch");
  const globalVehicleSearchClear = document.getElementById("globalVehicleSearchClear");
  const globalVehicleSearchResult = document.getElementById("globalVehicleSearchResult");
  const globalVehicleSearchList = document.getElementById("globalVehicleSearchList");

  const allVehicleSearchItems = vehicleCatalog
    .filter(brandItem => brandItem.market === DEFAULT_MARKET)
    .flatMap(brandItem =>
      brandItem.cars.map(carItem => ({
        market: brandItem.market,
        brandName: brandItem.name,
        brandShort: brandItem.short,
        carName: carItem.name
      }))
    );

  function resetGlobalVehicleSearch() {
    if (!globalVehicleSearch || !globalVehicleSearchClear || !globalVehicleSearchResult || !globalVehicleSearchList) return;
    globalVehicleSearch.value = "";
    globalVehicleSearchClear.hidden = true;
    globalVehicleSearchResult.textContent = "차량명을 입력해 주세요.";
    globalVehicleSearchList.innerHTML = "";
    globalVehicleSearchList.hidden = true;
  }

  function updateGlobalVehicleSearch() {
    if (!globalVehicleSearch || !globalVehicleSearchClear || !globalVehicleSearchResult || !globalVehicleSearchList) return;
    const keyword = globalVehicleSearch.value.trim().toLocaleLowerCase("ko-KR");
    globalVehicleSearchClear.hidden = !globalVehicleSearch.value;

    if (!keyword) {
      globalVehicleSearchResult.textContent = "차량명을 입력해 주세요.";
      globalVehicleSearchList.innerHTML = "";
      globalVehicleSearchList.hidden = true;
      return;
    }

    const results = allVehicleSearchItems.filter(item =>
      `${item.brandName} ${item.brandShort} ${item.carName}`
        .toLocaleLowerCase("ko-KR")
        .includes(keyword)
    );

    globalVehicleSearchResult.textContent = results.length
      ? `${results.length}대의 차량을 찾았습니다.`
      : "일치하는 차량이 없습니다.";

    globalVehicleSearchList.innerHTML = results.map(item => `
      <button type="button" class="vehicle-search-item integrated-vehicle-search__item"
        data-global-market="${item.market}"
        data-global-brand="${item.brandName}"
        data-global-car="${item.carName}">
        <strong>${item.carName}</strong>
        <span>${item.brandName}</span>
      </button>
    `).join("");
    globalVehicleSearchList.hidden = results.length === 0;
  }

  openVehicleSearchButton?.addEventListener("click", () => {
    resetGlobalVehicleSearch();
    vehicleSearchModal?.showModal();
    window.setTimeout(() => globalVehicleSearch?.focus(), 30);
  });

  closeVehicleSearchButton?.addEventListener("click", () => vehicleSearchModal?.close());
  globalVehicleSearch?.addEventListener("input", updateGlobalVehicleSearch);
  globalVehicleSearch?.addEventListener("search", updateGlobalVehicleSearch);
  globalVehicleSearchClear?.addEventListener("click", () => {
    resetGlobalVehicleSearch();
    globalVehicleSearch?.focus();
  });

  globalVehicleSearchList?.addEventListener("click", event => {
    const button = event.target.closest("[data-global-car]");
    if (!button) return;

    const nextMarket = button.dataset.globalMarket;
    const nextBrandName = button.dataset.globalBrand;
    const nextCarName = button.dataset.globalCar;
    const vehicleChanged =
      state.market !== nextMarket ||
      state.brandName !== nextBrandName ||
      state.carName !== nextCarName;

    state.market = nextMarket;
    state.brandName = nextBrandName;
    state.carName = nextCarName;
    state.paintId = "";
    state.step = 1;

    if (vehicleChanged) resetSelectionsAfterVehicleChange();

    vehicleSearchModal?.close();
    render();
    window.requestAnimationFrame(() => {
      scrollToNextSelection('.wizard-car-card', "start", 76);
    });
  });

  vehicleSearchModal?.addEventListener("click", event => {
    if (event.target === vehicleSearchModal) vehicleSearchModal.close();
  });

  const privacyModal = document.getElementById("privacyModal");
    const privacyOpenButton = document.getElementById("privacyOpenButton");

    privacyOpenButton?.addEventListener("click", () => {
      if (privacyModal?.showModal) privacyModal.showModal();
    });
  }

  function resetWizardToStart() {
    // 이전 견적 전송 과정에서 잠긴 버튼 상태까지 완전히 초기화합니다.
    nextButton.disabled = false;
    nextButton.classList.remove("is-submitting");
    nextButton.innerHTML = `다음 단계 ${arrowIcon()}`;
    actions.hidden = false;
    indicator.hidden = false;

    state.step = 1;
    state.maxReachedStep = 1;
    state.market = DEFAULT_MARKET;
    state.brandName = "";
    state.carName = "";
    state.paintId = "";
    state.trim = "";
    state.subTrim = "";
    state.selectedOptions = [];
    state.openOptionInfoId = "";
    state.usage = "";
    resetRentalConditions();
    state.initialCost = "";
    state.paymentAmount = "";
    state.installmentTerm = "";
    state.subsidyRegion = "";
    state.customerName = "";
    state.customerPhone = "";
    state.contactMethod = "";
    state.submitted = false;
    state.blockedSubmission = false;
    render();

    // 차량 선택을 초기화했으므로 첫 화면용 후기 영역도 다시 표시합니다.
    document.dispatchEvent(new CustomEvent("autogenie:wizard-reset"));

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindCompleteEvents() {
    const restart = document.getElementById("restartButton");
    restart?.addEventListener("click", resetWizardToStart);
  }

  function formatPhone(event) {
    const digits = event.target.value.replace(/\D/g, "").slice(0, 11);

    // 서울 지역번호(02)는 앞자리가 2자리이고, 그 외 번호는 앞자리가 3자리입니다.
    if (digits.startsWith("02")) {
      if (digits.length <= 2) {
        event.target.value = digits;
      } else if (digits.length <= 5) {
        event.target.value = `${digits.slice(0, 2)}-${digits.slice(2)}`;
      } else if (digits.length <= 9) {
        event.target.value = `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
      } else {
        event.target.value = `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
      }
      return;
    }

    if (digits.length <= 3) {
      event.target.value = digits;
    } else if (digits.length <= 6) {
      event.target.value = `${digits.slice(0, 3)}-${digits.slice(3)}`;
    } else if (digits.length <= 10) {
      event.target.value = `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    } else {
      event.target.value = `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
    }
  }

  function showValidation(message) {
    const validation = document.getElementById("validationMessage");
    if (validation) validation.textContent = message;
  }

  function setFieldError(input, errorElement, message) {
    if (!input || !errorElement) return;
    input.classList.toggle("is-invalid", Boolean(message));
    input.setAttribute("aria-invalid", message ? "true" : "false");
    errorElement.textContent = message;
  }

  function clearCustomerErrors() {
    const name = document.getElementById("customerName");
    const phone = document.getElementById("customerPhone");
    setFieldError(name, document.getElementById("customerNameError"), "");
    setFieldError(phone, document.getElementById("customerPhoneError"), "");
    showValidation("");
  }

  // 기존 차단 이름/번호 규칙에 걸리는 경우에만 별도 경고문을 표시합니다.
  function isBlockedEstimateIdentity(nameValue, phoneValue) {
    const normalizedName = (nameValue || "").trim().toLowerCase().replace(/\s/g, "");
    const blockedNames = [
      "테스트", "홍길동", "아무개", "관리자", "운영자", "담당자",
      "test", "tester", "admin", "administrator", "asdf", "qwer", "abc"
    ];
    const digits = (phoneValue || "").replace(/\D/g, "");
    const subscriberNumber = digits.slice(digits.startsWith("02") ? 2 : 3);
    const blockedNumbers = ["1234567", "7654321", "12341234", "12345678", "87654321"];
    const middleNumber = subscriberNumber.slice(0, -4);
    const lastNumber = subscriberNumber.slice(-4);
    const isRepeatedGroup = number => number.length >= 3 && /^(\d)\1+$/.test(number);
    return blockedNames.includes(normalizedName)
      || blockedNumbers.includes(subscriberNumber)
      || (isRepeatedGroup(middleNumber) && isRepeatedGroup(lastNumber));
  }

  const estimateBlockModal = document.getElementById("estimateBlockModal");
  document.querySelectorAll("[data-estimate-block-close]").forEach(button => {
    button.addEventListener("click", () => estimateBlockModal?.close());
  });
  // 차단 여부는 Google 시트의 방문자 ID 목록을 기준으로 확인합니다.
  // 과거 테스트용 localStorage 플래그는 더 이상 접속 경고 판정에 사용하지 않습니다.
  const ESTIMATE_BLOCK_BROWSER_KEY = "autogenie_estimate_blocked_browser_v1";
  function rememberEstimateBlockedBrowser() {
    // 구글 시트에 등록된 ID만 접속 경고 대상으로 삼습니다.
  }
  function showEstimateBlockedWarning() {
    if (estimateBlockModal?.open) return;
    if (estimateBlockModal?.showModal) estimateBlockModal.showModal();
    else alert("견적 신청이 제한되었습니다. 동일한 허위 신청이 지속될 경우 법적 조치가 취해질 수 있습니다.");
  }

  // Apps Script 웹 앱은 외부 도메인 호출 시 CORS 제한이 있을 수 있어 JSONP를 사용합니다.
  // 콜백은 구글 시트 내용이 아닌 {success, blocked}만 받습니다.
  // 요청 전 실제 차단목록을 조회합니다. null은 네트워크/조회 오류를 뜻합니다.
  // 공개 응답에서는 차단목록 전체가 아니라 차단 여부만 전달됩니다.
  function requestIpBlockStatus(ipAddress) {
    return new Promise(resolve => {
      if (!GOOGLE_APPS_SCRIPT_URL || GOOGLE_APPS_SCRIPT_URL.includes("여기에_") ||
          !ipAddress || ipAddress === "조회 실패") {
        resolve(null);
        return;
      }
      const callbackName = "agBlockCheck" + Math.random().toString(36).slice(2);
      const script = document.createElement("script");
      const url = new URL(GOOGLE_APPS_SCRIPT_URL);
      url.searchParams.set("action", "check_visitor_block");
      url.searchParams.set("ipAddress", ipAddress);
      url.searchParams.set("callback", callbackName);
      url.searchParams.set("_", String(Date.now()));
      let settled = false;
      let timeoutId;
      const finish = value => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        script.remove();
        delete window[callbackName];
        resolve(value);
      };
      window[callbackName] = result => {
        finish(result && result.success === true && typeof result.blocked === "boolean"
          ? result.blocked : null);
      };
      script.onerror = () => finish(null);
      timeoutId = setTimeout(() => finish(null), 12000);
      script.src = url.toString();
      document.head.appendChild(script);
    });
  }

  async function checkVisitorBlockOnEntry() {
    const ipAddress = await getPublicIpAddress();
    if (await requestIpBlockStatus(ipAddress) === true) {
      showEstimateBlockedWarning();
    }
  }
  checkVisitorBlockOnEntry();

  function isValidCustomerName(value) {
    const name = value.trim().replace(/\s+/g, " ");
    const normalizedName = name.toLowerCase().replace(/\s/g, "");
    const koreanName = /^[가-힣]{2,10}$/;
    const englishName = /^[A-Za-z]{2,20}(?: [A-Za-z]{2,20}){0,3}$/;

    // 대표적인 테스트·장난 입력과 동일 문자 반복을 차단합니다.
    const blockedNames = [
      "테스트", "홍길동", "아무개", "관리자", "운영자", "담당자",
      "test", "tester", "admin", "administrator", "asdf", "qwer", "abc"
    ];
    const isRepeatedCharacter = /^(.)\1+$/.test(normalizedName);
    const isBlockedName = blockedNames.includes(normalizedName);

    return (koreanName.test(name) || englishName.test(name))
      && !isRepeatedCharacter
      && !isBlockedName;
  }

  function isValidContactPhone(value) {
    const digits = value.replace(/\D/g, "");

    // 휴대전화 010, 인터넷전화 070, 서울 02, 기타 국내 지역번호를 허용합니다.
    const isMobile = /^010\d{8}$/.test(digits);
    const isInternetPhone = /^070\d{8}$/.test(digits);
    const isSeoulLandline = /^02\d{7,8}$/.test(digits);
    const isRegionalLandline = /^0(?:3[1-3]|4[1-4]|5[1-5]|6[1-4])\d{7,8}$/.test(digits);

    if (!(isMobile || isInternetPhone || isSeoulLandline || isRegionalLandline)) {
      return false;
    }

    const prefixLength = digits.startsWith("02") ? 2 : 3;
    const subscriberNumber = digits.slice(prefixLength);
    const lastNumber = subscriberNumber.slice(-4);
    const middleNumber = subscriberNumber.slice(0, -4);

    // 010-1111-3846 또는 010-3846-1111처럼 한쪽 번호만 반복되는 경우는 허용합니다.
    // 010-1111-2222처럼 가운데와 끝 번호가 모두 단일 숫자 반복인 경우만 차단합니다.
    const isRepeatedGroup = number => number.length >= 3 && /^(\d)\1+$/.test(number);
    const hasRepeatedBothGroups = isRepeatedGroup(middleNumber) && isRepeatedGroup(lastNumber);

    // 대표적인 순차형 테스트 번호는 차단합니다.
    const blockedNumbers = [
      "1234567", "7654321", "12341234", "12345678", "87654321"
    ];

    return !hasRepeatedBothGroups && !blockedNumbers.includes(subscriberNumber);
  }

  // 견적 단계 이동과 브라우저 뒤로가기/앞으로가기를 동기화합니다.
  const WIZARD_HISTORY_KEY = "autogenieWizardStep";

  function rememberWizardStep() {
    const previous = window.history.state || {};
    window.history.replaceState(
      { ...previous, [WIZARD_HISTORY_KEY]: { ...state } }, "", window.location.href
    );
  }

  function recordWizardStep() {
    const previous = window.history.state || {};
    window.history.pushState(
      { ...previous, [WIZARD_HISTORY_KEY]: { ...state } }, "", window.location.href
    );
  }

  function navigateWizardStep(targetStep) {
    if (targetStep === state.step) return;
    rememberWizardStep();
    state.step = targetStep;
    state.maxReachedStep = Math.max(state.maxReachedStep, targetStep);
    recordWizardStep();
    render();
    scrollToEstimate();
  }

  window.addEventListener("popstate", event => {
    // 모바일 트림 상세 화면만 닫는 뒤로가기는 견적 단계 뒤로가기로 취급하지 않습니다.
    if (trimDetailHistoryActive) {
      trimDetailHistoryActive = false;
      trimDetailHistoryExitPending = false;
      if (trimDetailModal?.open) trimDetailModal.close();
      rememberWizardStep();
      return;
    }
    const saved = event.state?.[WIZARD_HISTORY_KEY];
    if (!saved || !Number.isInteger(saved.step) || saved.step < 1 || saved.step > 5) return;
    Object.assign(state, saved);
    syncTrimWithPaint();
    render();
    scrollToEstimate();
  });

  function moveToConsultStep() {
    // 바로 신청으로 건너뛴 이용 방식은 실제 선택값도 상담 후 결정으로 저장합니다.
    if (!state.usage) {
      state.usage = "상담 후 결정";
      state.initialCost = "";
      state.paymentAmount = "";
      state.installmentTerm = "";
    }

    // 중간 화면은 표시하지 않고 이력만 남겨 모바일 뒤로가기도 한 단계씩 이동합니다.
    state.maxReachedStep = 5;
    rememberWizardStep();
    while (state.step < 5) {
      state.step += 1;
      recordWizardStep();
    }
    render();
    scrollToEstimate();
  }

  function validateCurrentStep() {
    const paint = currentPaint();
    if (paint && !getPaintConfigurations(paint).length) {
      showValidation("선택한 색상은 현재 공식 견적에서 적용 트림을 확인할 수 없습니다. 다른 외장 색상을 선택해 주세요.");
      return false;
    }
    if (state.step >= 3 && paint && (!state.trim || !state.subTrim || !isTrimAvailableForPaint(state.subTrim))) {
      showValidation("선택한 외장 색상에 맞는 세부모델과 트림을 먼저 선택해 주세요.");
      return false;
    }
    if (state.step === 1) {
      if (!state.brandName) {
        showValidation("브랜드를 선택해 주세요.");
        return false;
      }
      if (!state.carName) {
        showValidation("차량을 선택해 주세요.");
        return false;
      }
      if (!state.paintId) {
        showValidation("외장 색상을 선택해 주세요.");
        return false;
      }
      return true;
    }

    if (state.step === 2) {
      if (!state.trim) {
        showValidation("세부 모델을 선택해 주세요.");
        return false;
      }
      if (!state.subTrim) {
        showValidation("트림을 선택해 주세요.");
        return false;
      }
      if (!isTrimAvailableForPaint(state.subTrim)) {
        showValidation("선택한 외장 색상에 맞는 트림을 선택해 주세요.");
        return false;
      }
      return true;
    }

    if (state.step === 3) {
      if ((currentPaint()?.allowedConfigurations || currentPaint()?.allowedTrims) && (!state.trim || !state.subTrim || !isTrimAvailableForPaint(state.subTrim))) {
        showValidation("선택한 외장 색상에 맞는 트림을 먼저 선택해 주세요.");
        return false;
      }
      return true;
    }

    if (state.step === 4) {
      if (!state.usage) {
        showValidation("이용 방식을 선택해 주세요.");
        return false;
      }

      if (isRentalUsage()) {
        if (!rentalCostOptions.includes(state.rentalInitialCost)) {
          showValidation("초기비용을 선택해 주세요.");
          return false;
        }
        if (["선수금", "보증금"].includes(state.rentalInitialCost) && !rentalRateOptions.includes(state.rentalRate)) {
          showValidation(`${state.rentalInitialCost} 비율을 선택해 주세요.`);
          return false;
        }
        if (!mileageOptions.includes(state.mileage)) {
          showValidation("연간 주행거리를 선택해 주세요.");
          return false;
        }
        return true;
      }

      // 상담 후 결정은 추가 결제 조건 없이 STEP 05로 진행합니다.
      if (state.usage !== "할부 / 일시불") {
        return true;
      }

      if (!state.initialCost) {
        showValidation("결제 조건을 선택해 주세요.");
        return false;
      }
      if (state.initialCost === "선수금" && (state.paymentAmount === "" || !/^\d{1,7}$/.test(state.paymentAmount))) {
        showValidation("선수금을 만원 단위로 입력해 주세요. (선수금 없음: 0)");
        const amountInput = document.getElementById("paymentAmount");
        amountInput?.setAttribute("aria-invalid", "true");
        amountInput?.focus({ preventScroll: true });
        return false;
      }
      if (state.initialCost === "선수금" && !state.installmentTerm) {
        showValidation("할부기간을 선택해 주세요.");
        return false;
      }
      return true;
    }

    if (state.step === 5) {
      const name = document.getElementById("customerName");
      const phone = document.getElementById("customerPhone");
      const contactMethod = document.querySelector('input[name="contactMethod"]:checked');
      const privacy = document.getElementById("privacyAgree");
      const nameError = document.getElementById("customerNameError");
      const phoneError = document.getElementById("customerPhoneError");
      const contactMethodError = document.getElementById("contactMethodError");

      clearCustomerErrors();

      if (isElectricVehicle() && !state.subsidyRegion) {
        showValidation("전기차 보조금 확인 지역을 선택해 주세요.");
        document.getElementById("subsidyRegionSelect")?.focus();
        return false;
      }

      if (isBlockedEstimateIdentity(name.value, phone.value)) {
        rememberEstimateBlockedBrowser();
        showEstimateBlockedWarning();
        return false;
      }

      if (!isValidCustomerName(name.value)) {
        const message = "올바른 성함을 입력해 주세요.";
        setFieldError(name, nameError, message);
        name.focus();
        return false;
      }

      if (!isValidContactPhone(phone.value)) {
        const message = "올바른 연락처를 입력해 주세요.";
        setFieldError(phone, phoneError, message);
        phone.focus();
        return false;
      }

      if (!contactMethod) {
        const message = "상담 방법을 선택해 주세요.";
        setFieldError(document.querySelector('input[name="contactMethod"]'), contactMethodError, message);
        document.querySelector('input[name="contactMethod"]')?.focus();
        return false;
      }

      if (!privacy.checked) {
        showValidation("개인정보 수집 및 이용 동의가 필요합니다.");
        privacy.focus();
        return false;
      }

      state.customerName = name.value.trim().replace(/\s+/g, " ");
      state.customerPhone = phone.value;
      state.contactMethod = contactMethod.value;
    }

    return true;
  }

  function scrollToEstimate() {
    document.getElementById("estimate").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function buildEstimatePayload() {
    const paint = currentPaint();
    const pendingText = "상담 후 결정";

    // 제출 직전에 화면의 지역 선택값을 한 번 더 읽어
    // state와 실제 select 값이 어긋나는 상황을 방지합니다.
    const subsidyRegionSelect = document.getElementById("subsidyRegionSelect");
    if (subsidyRegionSelect && subsidyRegionSelect.value) {
      state.subsidyRegion = subsidyRegionSelect.value;
    }

    return {
      submittedAt: new Date().toLocaleString("ko-KR"),
      vehicleType: state.market === "domestic" ? "국산차" : "수입차",
      brand: state.brandName || pendingText,
      vehicle: state.carName || pendingText,
      exteriorColor: paintDisplayName(paint) || pendingText,
      model: state.trim || pendingText,
      trim: getTrimTextForMail(state.subTrim || pendingText),
      selectedOptions: getSelectedOptionSummary(),
      usageType: state.usage || pendingText,
      initialCostType: (isRentalUsage() ? state.rentalInitialCost : state.initialCost) || pendingText,
      initialCostRate: isRentalUsage()
        ? (state.rentalRate || "해당 없음")
        : state.initialCost !== "선수금"
        ? "해당 없음"
        : `${paymentAmountText()}${state.installmentTerm ? ` · 할부기간 ${state.installmentTerm}` : ""}`,
      paymentAmount: state.initialCost === "선수금" ? state.paymentAmount : "",
      installmentTerm: state.initialCost === "선수금" ? (state.installmentTerm || pendingText) : "해당 없음",
      annualMileage: isRentalUsage() ? (state.mileage || pendingText) : "해당 없음",

      // Apps Script의 data.subsidyRegion과 동일한 필드명으로 전송합니다.
      subsidyRegion: isElectricVehicle()
        ? (state.subsidyRegion || pendingText)
        : "해당 없음",

      customerName: state.customerName,
      customerPhone: state.customerPhone,
      contactMethod: state.contactMethod
    };
  }

  async function submitEstimateToGoogle() {
    if (!GOOGLE_APPS_SCRIPT_URL || GOOGLE_APPS_SCRIPT_URL.includes("여기에_")) {
      throw new Error("Apps Script 웹앱 URL이 설정되지 않았습니다.");
    }

    const payload = buildEstimatePayload();
    const securityData = getAutojiniSecurityData();
    const estimateIpAddress = await getPublicIpAddress();

    // Apps Script의 e.parameter에서 각 값을 안정적으로 읽을 수 있도록
    // application/x-www-form-urlencoded 형식으로 명시적으로 구성합니다.
    // 신청출처는 광고 유입경로와 별도로 실제 견적 사이트 도메인에서 판별합니다.
    // 네이버카페 전용 페이지는 기존처럼 window.AUTOGENIE_SUBMISSION_SOURCE = "naver_cafe"로 지정할 수 있습니다.
    const currentHost = location.hostname.toLowerCase().replace(/\.$/, "");
    const sourceByDomain = {
      "autogenie.agautoplan.com": { code: "", label: "오토지니" },
      "kcar.agautoplan.com": { code: "google", label: "구글" },
      "cafenaver.agautoplan.com": { code: "naver_cafe", label: "네이버카페" },
      "nkcar.agautoplan.com": { code: "naver_banner", label: "네이버배너" },
      "genesiscar.agautoplan.com": { code: "genesis", label: "제네시스" }
    };
    const explicitSource = String(window.AUTOGENIE_SUBMISSION_SOURCE || "").trim();
    const explicitMap = {
      naver_cafe: { code: "naver_cafe", label: "네이버카페" },
      google: { code: "google", label: "구글" },
      naver_banner: { code: "naver_banner", label: "네이버배너" },
      genesis: { code: "genesis", label: "제네시스" }
    };
    const estimateSource = sourceByDomain[currentHost] || explicitMap[explicitSource] ||
      { code: "", label: "오토지니" };

    const body = new URLSearchParams({
      submittedAt: payload.submittedAt || "",
      vehicleType: payload.vehicleType || "",
      brand: payload.brand || "",
      vehicle: payload.vehicle || "",
      exteriorColor: payload.exteriorColor || "",
      model: payload.model || "",
      trim: payload.trim || "",
      selectedOptions: payload.selectedOptions || "",
      usageType: payload.usageType || "",
      initialCostType: payload.initialCostType || "",
      initialCostRate: payload.initialCostRate || "",
      installmentTerm: payload.installmentTerm || "",
      annualMileage: payload.annualMileage || "",
      subsidyRegion: payload.subsidyRegion || "",
      customerName: payload.customerName || "",
      customerPhone: payload.customerPhone || "",
      contactMethod: payload.contactMethod || "",

      // 서버(Apps Script)에서 코드별로 출처와 이메일 제목을 구분합니다.
      submissionSource: estimateSource.code,
      applicationSource: estimateSource.label,
      siteSource: estimateSource.label,
      siteDomain: location.hostname,

      // 방문로그와 같은 방문자 ID를 사용해 고객이름을 연결합니다.
      visitorId: securityData.visitorId || "확인 불가",
      ipAddress: estimateIpAddress,
      visitSessionId: getOrCreateAutojiniVisitSessionId(),
      elapsedSeconds: String(securityData.elapsedSeconds || 0),
      ...window.AutoGenieTraffic?.getFields()
    });

    await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
      },
      body: body.toString()
    });
  }


  const privacyModal = document.getElementById("privacyModal");

  document.querySelectorAll("[data-privacy-close]").forEach(button => {
    button.addEventListener("click", () => privacyModal?.close());
  });

  privacyModal?.addEventListener("click", event => {
    const rect = privacyModal.getBoundingClientRect();
    const clickedOutside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (clickedOutside) privacyModal.close();
  });


  indicator.addEventListener("click", event => {
    const button = event.target.closest("[data-step-tab]");
    if (!button || button.disabled) return;

    const targetStep = Number(button.dataset.stepTab);
    if (!Number.isInteger(targetStep)) return;
    if (targetStep > state.maxReachedStep) return;

    navigateWizardStep(targetStep);
  });

  backButton.addEventListener("click", () => {
    if (state.step > 1) {
      navigateWizardStep(state.step - 1);
    }
  });

  consultButton?.addEventListener("click", () => {
    moveToConsultStep();
  });

  document.getElementById("mobileEstimateButton")?.addEventListener("click", () => {
    if (state.submitted) {
      scrollToEstimate();
      return;
    }
    moveToConsultStep();
  });

  nextButton.addEventListener("click", async () => {
    if (!validateCurrentStep()) return;

    if (state.step < 5) {
      navigateWizardStep(state.step + 1);
      return;
    }

    const originalText = nextButton.innerHTML;
    nextButton.disabled = true;
    nextButton.classList.add("is-submitting");
    nextButton.textContent = "견적 전송 중...";

    try {
      // no-cors POST는 서버 응답을 읽을 수 없으므로 보내기 전에 차단 여부를 별도로 확인합니다.
      const applicationIp = await getPublicIpAddress();
      const blockedStatus = await requestIpBlockStatus(applicationIp);
      if (blockedStatus === null) {
        throw new Error("차단 상태를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.");
      }
      if (blockedStatus === true) {
        state.blockedSubmission = true;
        state.submitted = true;
        render();
        scrollToEstimate();
        return;
      }
      await submitEstimateToGoogle();
      window.AutoGenieTraffic?.trackConversion();
      state.submitted = true;
      render();
      scrollToEstimate();
    } catch (error) {
      console.error(error);
      showValidation(error?.message?.includes("차단 상태")
        ? error.message : "견적 전송에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      nextButton.disabled = false;
      nextButton.classList.remove("is-submitting");
      nextButton.innerHTML = originalText;
    }
  });

  form.addEventListener("submit", event => event.preventDefault());

  const homeLogo = document.querySelector(".brand-mark");
  homeLogo?.addEventListener("click", event => {
    event.preventDefault();
    // 로고 클릭은 스크롤 이동이 아닌 전체 견적 초기화입니다.
    // 차량 딥링크(?car=...&brand=...)도 제거하고 처음 로딩 화면부터 재진입합니다.
    // 기존 단계/선택/후기 상태는 새 페이지 로딩 시 초기값으로 복원됩니다.
    window.location.replace(window.location.origin + window.location.pathname);
  });

  // 차량별 광고·배너용 딥링크: ?car=코나 또는 ?brand=현대&car=코나
  // 차량 선택 UI가 있는 STEP 01(외장 색상 영역)을 그대로 사용합니다.
  function applyVehicleDeepLink() {
    const params = new URL(window.location.href).searchParams;
    const carName = (params.get("car") || "").trim();
    const brandName = (params.get("brand") || "").trim();
    if (!carName) return;

    const matches = vehicleCatalog.filter(brand =>
      (!brandName || brand.name === brandName) &&
      brand.cars.some(car => car.name === carName) &&
      currentBrands().some(available => available.name === brand.name)
    );
    if (matches.length !== 1) return;

    state.market = DEFAULT_MARKET;
    state.brandName = matches[0].name;
    state.carName = carName;
    state.paintId = ""; // 외장 색상은 방문자가 직접 선택
    state.step = 1;
    state.maxReachedStep = 1;
  }


  // 차량 리스트를 직접 클릭했을 때와 동일한 위치(카드 상단 76px)로 이동합니다.
  // 로더가 보이는 동안 위치를 맞춰 사용자에게 스크롤 애니메이션이 보이지 않습니다.
  function scrollDeepLinkedVehicleToCard() {
    if (!state.carName || state.step !== 1) return;
    const target = content.querySelector(".wizard-car-card");
    if (!target) return;
    const oldHtmlBehavior = document.documentElement.style.scrollBehavior;
    const oldBodyBehavior = document.body.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";
    document.body.style.scrollBehavior = "auto";
    const destination = window.scrollY + target.getBoundingClientRect().top - 76;
    window.scrollTo({ top: Math.max(0, destination), left: 0, behavior: "instant" });
    document.documentElement.style.scrollBehavior = oldHtmlBehavior;
    document.body.style.scrollBehavior = oldBodyBehavior;
  }

  const vehicleLinkSelected = Boolean(new URL(window.location.href).searchParams.get("car")) && (() => {
    applyVehicleDeepLink();
    return Boolean(state.carName && state.step === 1);
  })();
  render();
  rememberWizardStep();
  deepLinkedVehicleReady = vehicleLinkSelected;
  if (vehicleLinkSelected && !landingLoader) {
    window.requestAnimationFrame(scrollDeepLinkedVehicleToCard);
  }
})();



