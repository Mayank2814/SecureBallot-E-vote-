#ifndef SECUREBALLOT_SHA256_H
#define SECUREBALLOT_SHA256_H

#include <cstddef>
#include <cstdint>
#include <string>

namespace secureballot {

/**
 * Self-contained FIPS 180-4 SHA-256 implementation (C++11, no OpenSSL required).
 */
class Sha256 {
public:
  Sha256();
  void update(const uint8_t* data, std::size_t length);
  void update(const std::string& text);
  std::string finalHex();

  static std::string hash(const std::string& input);

private:
  void transform(const uint8_t block[64]);

  uint32_t state_[8];
  uint64_t bitlen_;
  uint8_t buffer_[64];
  std::size_t bufferLen_;
};

} // namespace secureballot

#endif

