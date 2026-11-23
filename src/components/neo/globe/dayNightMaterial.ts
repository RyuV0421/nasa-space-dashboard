import { ShaderMaterial, TextureLoader, Vector3 } from 'three';

/**
 * 실제 태양 방향에 맞춰 낮(Blue Marble)과 밤(Black Marble, 도시 불빛)을 섞는 지구 셰이더.
 * 밤 면이 곧 소행성 관측이 가능한 지역이고, 도시 불빛은 빛 공해를 보여 준다.
 * 텍스처: NASA Visible Earth (three-globe 예제 이미지를 public/textures 로 복사해 직접 호스팅)
 */

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    // three-globe 의 지구 메시는 Y축으로 -90° 회전되어 있으므로 월드 좌표 법선을 쓴다
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D dayTexture;
  uniform sampler2D nightTexture;
  uniform vec3 sunDirection;
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    float sunCos = dot(normalize(vWorldNormal), normalize(sunDirection));
    float dayMix = smoothstep(-0.12, 0.12, sunCos);
    vec3 day = texture2D(dayTexture, vUv).rgb * 0.9;
    vec3 night = texture2D(nightTexture, vUv).rgb * 1.3 + vec3(0.004, 0.008, 0.02);
    vec3 color = mix(night, day, dayMix);
    // 박명 경계를 은은한 주황색으로
    float twilight = 1.0 - smoothstep(0.0, 0.2, abs(sunCos));
    color += vec3(0.22, 0.1, 0.03) * twilight * 0.3;
    gl_FragColor = vec4(color, 1.0);
  }
`;

let material: ShaderMaterial | null = null;

/** 페이지 전체에서 하나만 만들어 재사용한다 */
export function getDayNightMaterial(): ShaderMaterial {
  if (material) return material;
  const loader = new TextureLoader();
  const dayTexture = loader.load('/textures/earth-day.jpg');
  const nightTexture = loader.load('/textures/earth-night.jpg');
  dayTexture.anisotropy = 4;
  nightTexture.anisotropy = 4;
  material = new ShaderMaterial({
    uniforms: {
      dayTexture: { value: dayTexture },
      nightTexture: { value: nightTexture },
      sunDirection: { value: new Vector3(1, 0, 0) },
    },
    vertexShader,
    fragmentShader,
  });
  return material;
}

/** 태양 천정점(위도·경도)을 three-globe 좌표계 방향 벡터로 바꿔 셰이더에 전달 */
export function setSunDirection(lat: number, lng: number): void {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  const direction = getDayNightMaterial().uniforms.sunDirection.value as Vector3;
  direction.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
}
