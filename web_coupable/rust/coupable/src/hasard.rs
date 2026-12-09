//! Hasard à graine (mulberry32) : une même graine donne toujours la même manche.

#[derive(Clone)]
pub struct Hasard(u32);

impl Hasard {
    pub fn new(graine: u32) -> Hasard {
        Hasard(if graine == 0 { 1 } else { graine })
    }

    /// Un nombre dans [0, 1).
    pub fn f(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let a = self.0;
        let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
        t = (t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t))) ^ t;
        ((t ^ (t >> 14)) as f64) / 4_294_967_296.0
    }

    /// Un entier dans [0, n).
    pub fn n(&mut self, n: usize) -> usize {
        ((self.f() * n as f64) as usize).min(n.saturating_sub(1))
    }

    pub fn tirer<T: Copy>(&mut self, l: &[T]) -> T {
        l[self.n(l.len())]
    }

    /// Mélange (Fisher-Yates).
    pub fn melanger<T>(&mut self, l: &mut [T]) {
        for i in (1..l.len()).rev() {
            let j = self.n(i + 1);
            l.swap(i, j);
        }
    }
}
