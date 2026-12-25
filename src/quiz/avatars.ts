import auntie from '../assets/quiz/auntie.webp';
import elephant from '../assets/quiz/elephant.webp';
import grandma from '../assets/quiz/grandma.webp';
import grandpa from '../assets/quiz/grandpa.webp';
import traveler from '../assets/quiz/traveler.webp';
import uncle from '../assets/quiz/uncle.webp';
import worker from '../assets/quiz/worker.webp';

export const AVATARS: Record<string, { img: string; name: string; color: string }> = {
  grandpa: { img: grandpa, name: 'คุณตา', color: '#2F855A' },
  grandma: { img: grandma, name: 'คุณยาย', color: '#C97A2B' },
  uncle: { img: uncle, name: 'คุณลุง', color: '#3B86B8' },
  auntie: { img: auntie, name: 'คุณป้า', color: '#D9A21B' },
  traveler: { img: traveler, name: 'นักเดินทาง', color: '#B8443A' },
  worker: { img: worker, name: 'พี่สาว', color: '#8A5AA8' },
  elephant: { img: elephant, name: 'ช้างน้อย', color: '#6B7A8F' },
};
export const HUMAN_AVATARS = ['grandpa', 'grandma', 'uncle', 'auntie', 'traveler', 'worker'];
