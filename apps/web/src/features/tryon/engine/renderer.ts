import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Points,
  PointsMaterial,
  Scene,
  WebGLRenderer,
} from "three";

import { computeTorsoFit } from "./garment-fitting";
import type { JointName, SceneSize, SkeletonState } from "./types";
import { BONES, JOINT_NAMES } from "./types";

export interface RenderOptions {
  debug: boolean;
}

/**
 * Transparent WebGL overlay drawn on top of the mirrored <video>.
 * Orthographic camera in video-pixel units, so landmark maths maps 1:1 to the picture.
 */
export class TryOnRenderer {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, -5000, 5000);

  private readonly torso: Mesh;
  private readonly torsoEdges: LineSegments;
  private readonly jointPoints: Points;
  private readonly bones: LineSegments;
  private readonly jointPositions = new Float32Array(JOINT_NAMES.length * 3);
  private readonly bonePositions = new Float32Array(BONES.length * 2 * 3);
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(canvas: HTMLCanvasElement) {
    try {
      this.renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      throw new Error("WebGL is not available in this browser.");
    }
    this.renderer.setClearColor(0x000000, 0);

    const boxGeometry = new BoxGeometry(1, 1, 1);
    const boxMaterial = new MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.4 });
    this.torso = new Mesh(boxGeometry, boxMaterial);
    const edgesGeometry = new EdgesGeometry(boxGeometry);
    const edgesMaterial = new LineBasicMaterial({ color: 0x99f6e4 });
    this.torsoEdges = new LineSegments(edgesGeometry, edgesMaterial);
    this.torso.add(this.torsoEdges);

    const pointGeometry = this.dynamicGeometry(this.jointPositions);
    const pointMaterial = new PointsMaterial({ color: 0xfacc15, size: 8, sizeAttenuation: false });
    this.jointPoints = new Points(pointGeometry, pointMaterial);
    const boneGeometry = this.dynamicGeometry(this.bonePositions);
    const boneMaterial = new LineBasicMaterial({ color: 0xfacc15 });
    this.bones = new LineSegments(boneGeometry, boneMaterial);

    // Never frustum-cull: geometry is rewritten every frame.
    this.jointPoints.frustumCulled = false;
    this.bones.frustumCulled = false;
    this.torso.visible = false;
    this.scene.add(this.torso, this.jointPoints, this.bones);
    this.disposables.push(
      boxGeometry,
      boxMaterial,
      edgesGeometry,
      edgesMaterial,
      pointGeometry,
      pointMaterial,
      boneGeometry,
      boneMaterial,
    );
  }

  /** Scene units = video pixels. */
  setSceneSize({ width, height }: SceneSize): void {
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
  }

  /** Call when the canvas CSS size changes. */
  resize(cssWidth: number, cssHeight: number, devicePixelRatio: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(Math.max(1, cssWidth), Math.max(1, cssHeight), false);
  }

  render(skeleton: SkeletonState | null, opts: RenderOptions): void {
    if (skeleton) {
      const fit = computeTorsoFit(skeleton);
      this.torso.visible = true;
      this.torso.position.set(fit.position.x, fit.position.y, fit.position.z);
      this.torso.scale.set(fit.size.x, fit.size.y, fit.size.z);
      this.torso.rotation.set(fit.rotation.x, fit.rotation.y, fit.rotation.z);
      this.updateDebug(skeleton);
    } else {
      this.torso.visible = false;
    }
    const showDebug = opts.debug && skeleton !== null;
    this.jointPoints.visible = showDebug;
    this.bones.visible = showDebug;
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private dynamicGeometry(positions: Float32Array): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    return geometry;
  }

  private updateDebug(s: SkeletonState): void {
    const write = (target: Float32Array, offset: number, name: JointName) => {
      const j = s.joints[name];
      target[offset] = j.x;
      target[offset + 1] = j.y;
      target[offset + 2] = j.z;
    };
    JOINT_NAMES.forEach((name, i) => write(this.jointPositions, i * 3, name));
    BONES.forEach(([a, b], i) => {
      write(this.bonePositions, i * 6, a);
      write(this.bonePositions, i * 6 + 3, b);
    });
    this.jointPoints.geometry.attributes.position!.needsUpdate = true;
    this.bones.geometry.attributes.position!.needsUpdate = true;
  }
}
