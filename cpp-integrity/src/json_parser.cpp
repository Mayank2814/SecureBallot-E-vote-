#include "json_parser.h"

#include <cctype>
#include <cstdlib>
#include <stdexcept>

namespace secureballot {

namespace {

class Parser {
public:
  explicit Parser(const std::string& src) : src_(src), pos_(0) {}

  JsonValue parseRoot() {
    skipWhitespace();
    JsonValue val = parseValue();
    skipWhitespace();
    if (pos_ != src_.size()) {
      throw std::runtime_error("Unexpected trailing characters in JSON");
    }
    return val;
  }

private:
  const std::string& src_;
  std::size_t pos_;

  void skipWhitespace() {
    while (pos_ < src_.size() &&
           (src_[pos_] == ' ' || src_[pos_] == '\t' || src_[pos_] == '\r' || src_[pos_] == '\n')) {
      ++pos_;
    }
  }

  char peek() const {
    if (pos_ >= src_.size()) {
      throw std::runtime_error("Unexpected end of JSON input");
    }
    return src_[pos_];
  }

  char get() {
    char c = peek();
    ++pos_;
    return c;
  }

  JsonValue parseValue() {
    skipWhitespace();
    char c = peek();
    if (c == '{') return parseObject();
    if (c == '[') return parseArray();
    if (c == '"') {
      JsonValue v;
      v.type = JsonValue::TYPE_STRING;
      v.strVal = parseString();
      return v;
    }
    if (c == 't') return parseLiteral("true", true);
    if (c == 'f') return parseLiteral("false", false);
    if (c == 'n') return parseNull();
    if (c == '-' || std::isdigit(static_cast<unsigned char>(c))) return parseNumber();
    throw std::runtime_error("Malformed JSON value");
  }

  JsonValue parseLiteral(const char* lit, bool val) {
    for (std::size_t i = 0; lit[i] != '\0'; ++i) {
      if (get() != lit[i]) {
        throw std::runtime_error("Invalid JSON literal");
      }
    }
    JsonValue v;
    v.type = JsonValue::TYPE_BOOL;
    v.boolVal = val;
    return v;
  }

  JsonValue parseNull() {
    const char* lit = "null";
    for (std::size_t i = 0; i < 4; ++i) {
      if (get() != lit[i]) {
        throw std::runtime_error("Invalid JSON null literal");
      }
    }
    return JsonValue();
  }

  std::string parseString() {
    if (get() != '"') {
      throw std::runtime_error("Expected '\"' at start of string");
    }
    std::string out;
    while (true) {
      char c = get();
      if (c == '"') break;
      if (static_cast<unsigned char>(c) < 0x20) {
        throw std::runtime_error("Unescaped control character in JSON string");
      }
      if (c == '\\') {
        char esc = get();
        switch (esc) {
          case '"': out.push_back('"'); break;
          case '\\': out.push_back('\\'); break;
          case '/': out.push_back('/'); break;
          case 'b': out.push_back('\b'); break;
          case 'f': out.push_back('\f'); break;
          case 'n': out.push_back('\n'); break;
          case 'r': out.push_back('\r'); break;
          case 't': out.push_back('\t'); break;
          case 'u': {
            unsigned int code = 0;
            for (int i = 0; i < 4; ++i) {
              char h = get();
              code <<= 4;
              if (h >= '0' && h <= '9') code |= static_cast<unsigned int>(h - '0');
              else if (h >= 'a' && h <= 'f') code |= static_cast<unsigned int>(h - 'a' + 10);
              else if (h >= 'A' && h <= 'F') code |= static_cast<unsigned int>(h - 'A' + 10);
              else throw std::runtime_error("Invalid \\uXXXX escape in JSON string");
            }
            if (code <= 0x7Fu) {
              out.push_back(static_cast<char>(code));
            } else if (code <= 0x7FFu) {
              out.push_back(static_cast<char>(0xC0u | ((code >> 6) & 0x1Fu)));
              out.push_back(static_cast<char>(0x80u | (code & 0x3Fu)));
            } else {
              out.push_back(static_cast<char>(0xE0u | ((code >> 12) & 0x0Fu)));
              out.push_back(static_cast<char>(0x80u | ((code >> 6) & 0x3Fu)));
              out.push_back(static_cast<char>(0x80u | (code & 0x3Fu)));
            }
            break;
          }
          default:
            throw std::runtime_error("Invalid escape sequence in JSON string");
        }
      } else {
        out.push_back(c);
      }
    }
    return out;
  }

  JsonValue parseNumber() {
    std::size_t start = pos_;
    if (src_[pos_] == '-') ++pos_;
    if (pos_ >= src_.size() || !std::isdigit(static_cast<unsigned char>(src_[pos_]))) {
      throw std::runtime_error("Invalid JSON number");
    }
    if (src_[pos_] == '0') {
      ++pos_;
    } else {
      while (pos_ < src_.size() && std::isdigit(static_cast<unsigned char>(src_[pos_]))) {
        ++pos_;
      }
    }

    bool isFloat = false;
    if (pos_ < src_.size() && src_[pos_] == '.') {
      isFloat = true;
      ++pos_;
      if (pos_ >= src_.size() || !std::isdigit(static_cast<unsigned char>(src_[pos_]))) {
        throw std::runtime_error("Invalid JSON decimal number");
      }
      while (pos_ < src_.size() && std::isdigit(static_cast<unsigned char>(src_[pos_]))) {
        ++pos_;
      }
    }
    if (pos_ < src_.size() && (src_[pos_] == 'e' || src_[pos_] == 'E')) {
      isFloat = true;
      ++pos_;
      if (pos_ < src_.size() && (src_[pos_] == '+' || src_[pos_] == '-')) ++pos_;
      if (pos_ >= src_.size() || !std::isdigit(static_cast<unsigned char>(src_[pos_]))) {
        throw std::runtime_error("Invalid JSON exponent");
      }
      while (pos_ < src_.size() && std::isdigit(static_cast<unsigned char>(src_[pos_]))) {
        ++pos_;
      }
    }

    std::string numStr = src_.substr(start, pos_ - start);
    JsonValue v;
    if (isFloat) {
      v.type = JsonValue::TYPE_DOUBLE;
      v.doubleVal = std::strtod(numStr.c_str(), nullptr);
    } else {
      v.type = JsonValue::TYPE_INT;
      v.intVal = std::strtoll(numStr.c_str(), nullptr, 10);
    }
    return v;
  }

  JsonValue parseArray() {
    get(); // '['
    JsonValue arr;
    arr.type = JsonValue::TYPE_ARRAY;
    skipWhitespace();
    if (peek() == ']') {
      get();
      return arr;
    }
    while (true) {
      arr.arrayVal.push_back(parseValue());
      skipWhitespace();
      char c = get();
      if (c == ']') break;
      if (c != ',') throw std::runtime_error("Expected ',' or ']' in JSON array");
    }
    return arr;
  }

  JsonValue parseObject() {
    get(); // '{'
    JsonValue obj;
    obj.type = JsonValue::TYPE_OBJECT;
    skipWhitespace();
    if (peek() == '}') {
      get();
      return obj;
    }
    while (true) {
      skipWhitespace();
      std::string key = parseString();
      skipWhitespace();
      if (get() != ':') {
        throw std::runtime_error("Expected ':' after object key");
      }
      obj.objectVal[key] = parseValue();
      skipWhitespace();
      char c = get();
      if (c == '}') break;
      if (c != ',') throw std::runtime_error("Expected ',' or '}' in JSON object");
    }
    return obj;
  }
};

} // namespace

JsonValue parseJson(const std::string& input) {
  Parser parser(input);
  return parser.parseRoot();
}

} // namespace secureballot

